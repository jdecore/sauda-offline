#!/usr/bin/env bash
# Run the Sauda GGUF on a laptop with llama.cpp.
#
# Usage:
#   bash scripts/run_laptop.sh                            # ./Qwen3.5-0.8B.Q4_K_M.gguf
#   bash scripts/run_laptop.sh /path/to/model.gguf        # explicit path
#   PORT=8080 HOST=0.0.0.0 bash scripts/run_laptop.sh
#
# Requires llama-server on PATH (brew install llama.cpp, the Windows release zip,
# or a build from https://github.com/ggml-org/llama.cpp).
set -euo pipefail

MODEL="${1:-Qwen3.5-0.8B.Q4_K_M.gguf}"
PORT="${PORT:-8080}"
HOST="${HOST:-0.0.0.0}"
CTX="${CTX:-2048}"
# 0 for the CPU build (measured: ~49 tok/s generation). Set NGL=99 only with a
# GPU build and enough VRAM.
NGL="${NGL:-0}"

SERVER_BIN="llama-server"
if ! command -v llama-server >/dev/null 2>&1; then
  # Local build downloaded by the agent (gitignored).
  LOCAL_SERVER="$(cd "$(dirname "$0")/.." && pwd)/tools/llama-b12823/llama-server"
  if [ -x "$LOCAL_SERVER" ]; then
    SERVER_BIN="$LOCAL_SERVER"
  else
    echo "llama-server was not found on PATH." >&2
    echo "  macOS:   brew install llama.cpp" >&2
    echo "  Windows: download the ...bin-win-cpu-x64.zip from github.com/ggml-org/llama.cpp/releases" >&2
    echo "  Linux:   build from github.com/ggml-org/llama.cpp" >&2
    exit 1
  fi
fi

if [ ! -f "$MODEL" ]; then
  echo "Model not found: $MODEL" >&2
  echo "Download the Q4_K_M GGUF from the Hugging Face repo first (Runbook D)." >&2
  exit 1
fi

echo "Sauda · llama-server"
echo "  model: $MODEL"
echo "  http://127.0.0.1:${PORT}  (LAN: http://<this-machine-ip>:${PORT})"
echo "  thinking: disabled · context: ${CTX} · GPU layers: ${NGL}"
echo "  CORS: * (the web app runs on another localhost port)"
echo

# --jinja makes llama.cpp use the GGUF's own Qwen chat template, so
# enable_thinking=false is honored instead of a hard-coded legacy template.
# --cors-origins '*' is the current default; it is explicit so older builds
# behave the same for the browser app.
exec "$SERVER_BIN" \
  -m "$MODEL" \
  --host "$HOST" \
  --port "$PORT" \
  --ctx-size "$CTX" \
  --n-gpu-layers "$NGL" \
  --jinja \
  --cors-origins "*" \
  --chat-template-kwargs '{"enable_thinking":false}'
