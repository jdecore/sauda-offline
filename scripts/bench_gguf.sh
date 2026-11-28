#!/usr/bin/env bash
# Measure tokens/s and RAM of a running llama-server, using the server's own timings.
# Usage: bash scripts/bench_gguf.sh [path/to/model.gguf] [port]
# If the model path is given and nothing listens yet, the script starts llama-server
# with the Sauda flags, benchmarks, then stops it.
set -euo pipefail

MODEL="${1:-Qwen3.5-0.8B.Q4_K_M.gguf}"
PORT="${2:-8080}"
BASE="http://127.0.0.1:${PORT}"
SYSTEM='You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values.'
PROMPT='salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC'
STARTED=0
LOG="$(mktemp -t sauda-llama.XXXXXX.log)"

cleanup() {
  if [ "$STARTED" = "1" ] && [ -n "${LLAMA_PID:-}" ]; then
    kill "$LLAMA_PID" 2>/dev/null || true
    wait "$LLAMA_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

if ! curl -sf "${BASE}/health" >/dev/null 2>&1; then
  if [ ! -f "$MODEL" ]; then
    echo "No llama-server on ${BASE} and model not found: $MODEL" >&2
    echo "Start it first: ./llama-server -m $MODEL --port ${PORT} --chat-template-kwargs '{\"enable_thinking\":false}'" >&2
    exit 1
  fi
  echo "Starting llama-server with $MODEL ..."
  llama-server -m "$MODEL" --host 127.0.0.1 --port "$PORT" \
    --chat-template-kwargs '{"enable_thinking":false}' >"$LOG" 2>&1 &
  LLAMA_PID=$!
  STARTED=1
  for _ in $(seq 1 120); do
    curl -sf "${BASE}/health" >/dev/null 2>&1 && break
    sleep 1
  done
  curl -sf "${BASE}/health" >/dev/null 2>&1 || { echo "server did not become healthy; log:"; tail -40 "$LOG"; exit 1; }
fi

BODY=$(PROMPT="$PROMPT" SYSTEM="$SYSTEM" python3 - <<'PY'
import json, os
print(json.dumps({
    "model": "sauda",
    "messages": [
        {"role": "system", "content": os.environ["SYSTEM"]},
        {"role": "user", "content": os.environ["PROMPT"]},
    ],
    "temperature": 0.2,
    "max_tokens": 200,
    "stream": False,
}))
PY
)

RESP="$(curl -sS "${BASE}/v1/chat/completions" -H 'Content-Type: application/json' -d "$BODY")"
echo "$RESP" > /tmp/sauda-bench-response.json

python3 - "$RESP" <<'PY'
import json, os, subprocess, sys
raw = sys.argv[1]
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    print("Not JSON from server:", raw[:400]); raise SystemExit(1)
timings = data.get("timings") or {}
print("--- llama-server timings ---")
for key in ("prompt_n", "prompt_ms", "prompt_per_second", "predicted_n", "predicted_ms", "predicted_per_second"):
    if key in timings:
        print(f"{key}: {timings[key]}")
usage = data.get("usage") or {}
if usage:
    print("usage:", usage)

# Resident memory of the server process (Linux / Termux).
try:
    pid = subprocess.check_output(["pgrep", "-f", "llama-server"], text=True).split()[0]
    rss_kb = int(subprocess.check_output(["ps", "-o", "rss=", "-p", pid], text=True).strip())
    print(f"llama-server RSS: {rss_kb/1024:.1f} MiB")
except Exception as exc:
    print("RAM: unavailable (", exc, ")")

choice = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
print("\n--- output ---")
print(choice[:600])
try:
    obj = json.loads(choice)
    print("\nJSON valid: yes; keys:", len(obj))
except Exception:
    print("\nJSON valid: no")
PY

if [ "$STARTED" = "1" ]; then
  echo "Server log: $LOG"
fi
