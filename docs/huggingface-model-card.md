---
base_model: Qwen/Qwen3.5-0.8B
library_name: peft
language:
  - ur
  - zh
  - es
  - en
tags:
  - qwen
  - qwen3.5
  - lora
  - gguf
  - llama.cpp
  - rice
  - whatsapp
  - json
---

# Sauda — Qwen3.5-0.8B for rice-trade WhatsApp orders

A LoRA adapter and Q4_K_M GGUF that turn messy rice-trade messages in **Roman
Urdu, Urdu, Chinese or Spanish** into the same 11-key JSON order, with `null`
for anything the message did not say. Runs fully offline with llama.cpp; no cloud,
no API key.

- Code, data generator and notebooks: <https://github.com/jdecore/sauda-offline>
- Base model: `Qwen/Qwen3.5-0.8B` (loaded via `unsloth/Qwen3.5-0.8B`)
- Hackathon: Qwen Local Hackathon 2026

## Files

| File | What it is |
|---|---|
| `Qwen3.5-0.8B.Q4_K_M.gguf` | 547,308,512 bytes; llama.cpp Q4_K_M, thinking disabled |
| `sauda-adapter.zip` | LoRA adapter (r=16, alpha=16) + tokenizer + chat template |
| `train.jsonl`, `eval.jsonl` | the synthetic dataset splits used here |
| `varieties.json` | closed rice-variety reference used by the app |

## Output contract

Exactly these 11 keys, in this order:

```json
{
  "lang": "roman-urdu",
  "buyer_country": "PK",
  "variety": "1121 steam",
  "grade": null,
  "quantity": 500,
  "unit": "bori",
  "destination_port": "Karachi",
  "incoterm": "CIF",
  "deadline": "2026-12-15",
  "payment": "LC",
  "original_message": "salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC"
}
```

Closed vocabulary: varieties `1121 steam`, `Super Basmati`, `KSK-133`, `IRRI-6`,
`parboiled`; grades `25% broken`, `moisture <=14%`, `aged 1-2y`; units `bori`,
`maund`, `kg`, `MT`, `container`; ports `Karachi`, `Port Qasim`, `Valencia`,
`Shanghai`, `Buenaventura`; incoterms `FOB`, `CIF`, `EXW`; payments `LC`, `TT`,
`Easypaisa`, `JazzCash`. The app drops any value outside this vocabulary.

System prompt:

> You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the
> schema. null for missing fields. Never invent values.

## Training

| | |
|---|---|
| Method | LoRA `r=16`, `alpha=16`, dropout 0, `q/k/v/o/gate/up/down_proj` |
| SFT | 2 epochs, batch 2 × grad-accum 4, lr `2e-4`, warmup 5, `adamw_8bit`, seed `3407`, `max_seq_length=1024` |
| Hardware | Tesla T4 (free Colab), **577.3 s**, peak **1.47 GiB**, train loss **0.3211** |
| Stack | Unsloth 2026.11.12 · torch 2.14.1+cu130 · transformers 5.2.0 · trl 0.22.2 · peft 0.21.2 |
| Thinking | disabled in the chat template and at the server |

Data: **1000 fully synthetic orders** (900 train / 40 valid / 60 eval), generated
by `scripts/gen_dataset.py` with seed 3407. Mix: 40% Roman Urdu, 20% Urdu script,
20% Chinese, 20% Spanish (Spain 3/4, Mexico 1/4). No scraped chats or customer
records. Eval is disjoint from train/valid by prompt.

## Evaluation

60 held-out orders, greedy decoding, thinking disabled, all failures kept:

| Metric | Base | Fine-tuned |
|---|---:|---:|
| JSON valid | 0.0% | **100.0%** |
| All fields exact | 0.0% | **93.3%** |
| Field micro-F1 | 7.9 | **99.1** |

| Language | Rows | All fields exact | Micro-F1 |
|---|---:|---:|---:|
| roman-urdu | 24 | 0% → **100%** | 5.0 → **100.0** |
| urdu | 12 | 0% → **100%** | 8.0 → **100.0** |
| zh | 12 | 0% → **100%** | 13.2 → **100.0** |
| es | 12 | 0% → **66.7%** | 3.9 → **95.9** |

The Spanish gap is only `buyer_country` on 4 rows flipping `ES`/`MX`; those
messages do not state the country. Every other Spanish field is correct.

Real before/after on held-out row 5:

Prompt:

```
assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai..
```

Base (invalid contract):

```json
{"order": {"type": "rice-trade", "location": "qasim port", "date": "31 december", "condition": "market tight", "quantity": "2 containers", "product": "super basmati"}}
```

Fine-tuned (exact):

```json
{"lang": "roman-urdu", "buyer_country": "PK", "variety": "Super Basmati", "grade": null, "quantity": 2, "unit": "container", "destination_port": "Port Qasim", "incoterm": "FOB", "deadline": "2026-12-31", "payment": null, "original_message": "assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai.."}
```

Laptop runtime (llama.cpp b12823 CPU, Ryzen 7 8845HS, ctx 2048): **49.3 tok/s**
generation, 371.9 prompt tok/s, 970 MiB RSS fresh. Phone run pending.

## Run with llama.cpp

```bash
llama-server -m Qwen3.5-0.8B.Q4_K_M.gguf \
  --host 127.0.0.1 --port 8080 --ctx-size 2048 \
  --jinja --chat-template-kwargs '{"enable_thinking":false}'
```

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"sauda","messages":[
    {"role":"system","content":"You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values."},
    {"role":"user","content":"salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC"}],
    "temperature":0.2,"max_tokens":400,
    "chat_template_kwargs":{"enable_thinking":false}}'
```

On Windows PowerShell 5.1, pass the JSON template settings through the
`LLAMA_ARG_CHAT_TEMPLATE_KWARGS` environment variable instead of the CLI flag.

## Limitations

- Trained on synthetic, template-composed messages; this measures format learning
  and slot extraction on Sauda's phrasing style, **not open-world generalization**
  to arbitrary WhatsApp traffic.
- 4/12 Spanish rows differ only in `ES` vs `MX`, which the text often does not
  state; those rows stay in the score.
- Conservative normalization: numbers written as words and dates without an
  explicit day often stay `null` rather than being guessed.
- Not a production trading system. It extracts an order; a human confirms price,
  quality, contract and payment.

## License

Code and the synthetic dataset are MIT (see the GitHub repo). The base model keeps
its own Qwen license; check the base model card before redistribution.
