#!/usr/bin/env bash
# Send one order per language to a running Sauda llama-server and assert that
# each reply is a schema-shaped JSON object.
#
# Usage:
#   bash scripts/smoke.sh                     # http://127.0.0.1:8080
#   BASE_URL=http://127.0.0.1:8080 bash scripts/smoke.sh
#
# Requires curl and python3 on PATH. On Windows use scripts/smoke.ps1.
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:8080}"
SYSTEM='You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values.'

if ! curl -sf "${BASE_URL}/health" >/dev/null 2>&1; then
  echo "No llama-server at ${BASE_URL}." >&2
  echo "Start it first: bash scripts/run_laptop.sh sauda-q4_k_m.gguf" >&2
  exit 1
fi

TMP="$(mktemp -d -t sauda-smoke.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

send() {
  local id="$1" text="$2"
  python3 - "$id" "$text" "$SYSTEM" > "${TMP}/${id}.req" <<'PY'
import json, sys
order_id, text, system = sys.argv[1], sys.argv[2], sys.argv[3]
print(json.dumps({
    "model": "sauda",
    "messages": [
        {"role": "system", "content": system},
        {"role": "user", "content": text},
    ],
    "temperature": 0.2,
    "max_tokens": 400,
    "chat_template_kwargs": {"enable_thinking": False},
}))
PY
  curl -sf "${BASE_URL}/v1/chat/completions" \
    -H 'Content-Type: application/json' \
    --data-binary "@${TMP}/${id}.req" > "${TMP}/${id}.resp"
}

echo "Sauda smoke test against ${BASE_URL}"
send ru 'salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC'
send ur 'اسلام علیکم، مجھے 1000 بوری KSK-133 چاہیے، EXW، 20 فروری سے پہلے، جاز کیش'
send zh '老板你好，需要IRRI-6，2个集装箱，25%碎米，CIF上海，1月10号前，信用证，谢谢'
send es 'Hola, necesito 25 toneladas de Super Basmati, FOB Valencia, para el 15 de diciembre, pago LC'

python3 - "$TMP" <<'PY'
import json, pathlib, sys

KEYS = ["lang", "buyer_country", "variety", "grade", "quantity", "unit",
        "destination_port", "incoterm", "deadline", "payment", "original_message"]
EXPECT = {"ru": "roman-urdu", "ur": "urdu", "zh": "zh", "es": "es"}
root = pathlib.Path(sys.argv[1])

failures = 0
for name, want_lang in EXPECT.items():
    raw = (root / f"{name}.resp").read_text(encoding="utf-8")
    try:
        envelope = json.loads(raw)
        content = envelope["choices"][0]["message"]["content"]
        order = json.loads(content)
    except Exception as exc:
        print(f"FAIL {name}: no usable JSON ({type(exc).__name__}: {exc})")
        print("  raw:", raw[:300].replace("\n", " "))
        failures += 1
        continue

    problems = []
    if not isinstance(order, dict):
        problems.append("not an object")
    else:
        if list(order) != KEYS:
            problems.append(f"keys {list(order)}")
        if order.get("lang") != want_lang:
            problems.append(f"lang {order.get('lang')!r} != {want_lang!r}")
        if order.get("original_message") is None:
            problems.append("original_message is null")
    timings = envelope.get("timings") or {}
    rate = timings.get("predicted_per_second")
    rate_text = f"{rate:.1f} tok/s" if isinstance(rate, (int, float)) else "rate n/a"

    if problems:
        failures += 1
        print(f"FAIL {name}: " + "; ".join(problems))
    else:
        print(f"OK   {name}: {order['lang']} · {order['variety']} · "
              f"{order['quantity']} {order['unit']} · {rate_text}")

if failures:
    print(f"\n{failures} of {len(EXPECT)} orders failed.")
    raise SystemExit(1)
print(f"\n4/4 valid JSON.")
PY
