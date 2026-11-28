# Sauda Offline
**The bazaar never goes offline.** · *Bazaar kabhi offline nahi hota.*

> An order clerk that lives in your pocket. Paste a messy WhatsApp rice order —
> Roman Urdu, اردو, 中文, Español — and get a clean, strict-JSON order card plus a
> reply in the customer's language. **Airplane mode on. No account. No API key.
> No data leaves the device.** A 547 MB fine-tuned Qwen3.5-0.8B, running on
> hardware you already own.

Qwen Local Hackathon 2026 · MIT · GGUF 547 MB · 4 languages · 0 API keys · [Code](https://github.com/jdecore/sauda-offline)

---

# Part I — The product

## The problem: the bazaar runs on WhatsApp, and WhatsApp is chaos

Rice trade does not happen in ERP forms. It happens here:

```
salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC, jaldi confirm karo
```

One breath, seven business fields — variety, quantity, unit, port, incoterm,
deadline, payment — with typos, abbreviations and code-switching. Today a human
re-types that into a ledger, or trusts a generic chatbot that rambles and
invents. Four things break:

1. **Messy multilingual orders.** The exporter thinks in Roman Urdu — the most
   widely adopted texting style in Pakistan. The buyer writes in Chinese or
   Spanish. Every manual re-key is a chance to lose a decimal, a port, a date.
2. **The trade is trilingual; the clerk is not.** China is the biggest volume
   buyer of Pakistani rice. Spain is a real, paying basmati customer. Mexico is
   opening. A Pakistani SME cannot staff a desk fluent in all three.
3. **Connectivity is not a utility you can trust.** Internet shutdowns and
   outages have hit Pakistan-administered Kashmir (100+ days from June 2026)
   and Islamabad/Rawalpindi (Sep 2026). Cloud AI assumes always-on internet.
   The bazaar does not have it — and business cannot stop when the signal does.
4. **Cloud AI costs money and leaks your order book.** Per-token fees, accounts,
   API keys — and your customers, prices and volumes leave the device. For a
   commission agent, the order book *is* the business.

## The solution: one narrow job, done perfectly, offline

Sauda is deliberately **not** a chatbot. It has one job: turn a messy order into
the same 11-key JSON, every time — and say `null` when the message did not say
it. **A blank is safer than a wrong quantity.**

- 📴 **Fully on-device.** Laptop or a mid-range Android (Termux + llama.cpp).
  Airplane mode is a feature, not a limitation.
- 💸 **Zero marginal cost.** No API key, no subscription, no per-order fee.
- 🔒 **Private by construction.** The order book never leaves the machine.
- 🌐 **Four languages, one contract.** Roman Urdu / Urdu / Chinese / Spanish in;
  strict JSON + a reply in the sender's language out.

## The market: one grain, three countries, four languages

Every claim below is dated and sourced in [Sources and dates](#sources-and-dates).

| Country | Role in the rice economy | Why it is in Sauda |
|---|---|---|
| 🇵🇰 **Pakistan** | 4th-largest rice exporter; agriculture ≈24% of GDP, ≈37% of employment; median age ~21. Commerce runs on WhatsApp (~52M users; #2 country for WhatsApp Business downloads), written in Roman Urdu. | The user. The seller. The language the app must read first. |
| 🇨🇳 **China** | The biggest volume buyer of Pakistani rice — broken rice and IRRI-6 for noodles and snacks; hybrid non-basmati shipments expected at 500–600k t (2025–26). | The volume lane. Chinese orders are a core input, not a bonus. |
| 🇪🇸 **Spain** | A Hispanic customer that already exists: ~$21.4M of Pakistani husked rice in 2025, +43% Jan–Jun 2026. | Spanish in Sauda is not decoration — it is a real trade lane. |
| 🇲🇽 **Mexico** | The lane that is opening: a phytosanitary ban on Pakistani rice is under negotiation (MoC Year Book 2024–25). | Day-one coverage for the next Hispanic market. |
| 🇨🇴 **Colombia** | The builder — and the science bridge: Fedearroz + Universidad del Tolima + South China Agricultural University signed a joint rice research center; forum in Ibagué, Nov 2026. | **Sauda does not claim Colombia imports Pakistani rice.** The connection is science, and the person who built this. Coffee is the return leg of the story. |

**Why these four languages and no others:** Roman Urdu/Urdu is the seller;
Chinese is the volume buyer; Spanish is the existing (ES) and opening (MX)
Hispanic lane. The app's language list *is* the trade map.

## Who it is for

Pakistani rice exporters, brokers and commission agents whose orders arrive as
chat, not forms. Importers in Valencia and Madrid. Chinese processors buying
broken rice. Anyone who has ever lost an order to a misread message.

## What it is NOT

Not a general translator. Not a chatbot. Not a market forecaster. A narrow order
clerk that prefers `null` over a guess — and runs when the internet does not.

## The name

*Sauda* (سودا) means **"the deal / the goods"** in the bazaar — and **"passion"**
in Urdu poetry. Both.

*🇨🇴 Hecho desde Colombia, para el bazaar de Pakistán — del tinto al chai.*

## Status (honest)

**Complete:** dataset, training (577 s on a free Colab T4), real held-out
evaluation (100% JSON-valid, 93.3% all-fields-exact, 99.1 micro-F1), GGUF +
adapter export, laptop run 4/4 schema-valid at ~49 tok/s on CPU.
**PENDING (human steps, never invented):** phone speed, Hugging Face repo, demo
post. Anything not measured yet is marked PENDING below.

---

# Part II — The engineering

## The model

| | |
|---|---|
| Base | Qwen3.5-0.8B (`unsloth/Qwen3.5-0.8B`, fallback `Qwen/Qwen3.5-0.8B`) |
| Method | LoRA r=16, alpha=16, targets q/k/v/o/gate/up/down_proj, Unsloth gradient checkpointing |
| Training | 2 epochs, batch 2 × grad-accum 4, lr 2e-4, warmup 5, adamw_8bit, seed 3407, max_seq_length=1024 |
| Training run | 577.3 s on a Tesla T4, peak 1.47 GiB, train loss 0.3211 (Unsloth 2026.11.12, transformers 5.2.0) |
| Thinking | disabled everywhere: chat template `enable_thinking=False`, llama-server `--chat-template-kwargs '{"enable_thinking":false}'` |
| Export | GGUF Q4_K_M, 547 MB (522 MiB, 547,308,512 bytes) |
| Runtime | llama.cpp `llama-server`, fully local; no paid API |

## Data

Fully synthetic, generated by `scripts/gen_dataset.py` with seed 3407 — no
scraped chats, no customer records. See `data/README.md`.

| Split | Rows | Roman Urdu | Urdu | Chinese | Spanish |
|---|---|---|---|---|---|
| train.jsonl | 900 | 360 (40%) | 180 (20%) | 180 (20%) | 180 (20%) |
| valid.jsonl | 40 | 16 | 8 | 8 | 8 |
| eval.jsonl | 60 | 24 | 12 | 12 | 12 |

`python scripts/validate_data.py` reports 100% schema-valid, splits disjoint,
1000 unique prompts. Spanish is 3/4 Spain (ES) and 1/4 Mexico (MX); Mexican
orders use `destination_port: null` because the fixed port vocabulary has no
Mexican port and the generator never invents one.

## The JSON contract

`schema/order.schema.json`, 11 English keys:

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

System prompt, fixed:

```
You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values.
```

Vocabulary is closed: varieties 1121 steam, Super Basmati, KSK-133, IRRI-6,
parboiled; grades 25% broken, moisture <=14%, aged 1-2y; units bori, maund, kg,
MT, container; ports Karachi, Port Qasim, Valencia, Shanghai, Buenaventura;
incoterms FOB, CIF, EXW; payments LC, TT, Easypaisa, JazzCash.

## Results (measured, not written by hand)

Real run `sauda-20261128-015105`; evidence in `results/` (`run.json`,
`metrics_pre_export.md`, `comparison.json`) and `results/metrics.md`. Greedy
decoding, thinking disabled, all 60 held-out orders, failures kept.

| Metric | Base | Fine-tuned |
|---|---|---|
| JSON valid | 0.0% | 100.0% |
| All fields exact | 0.0% | 93.3% |
| Field micro-F1 | 7.9 | 99.1 |

| Language | Rows | JSON valid | All fields exact | Micro-F1 |
|---|---|---|---|---|
| roman-urdu | 24 | 0% → 100% | 0% → 100% | 5.0 → 100.0 |
| urdu | 12 | 0% → 100% | 0% → 100% | 8.0 → 100.0 |
| zh | 12 | 0% → 100% | 0% → 100% | 13.2 → 100.0 |
| es | 12 | 0% → 100% | 0% → 66.7% | 3.9 → 95.9 |

The entire 6.7% gap from perfect is `buyer_country` on 4 Spanish rows flipping
between ES and MX; those messages do not state the country, so it is genuinely
ambiguous. Every other Spanish field is correct.

## Before and after (real, held-out row 5)

Prompt:

```
assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai..
```

Base Qwen3.5-0.8B — invalid JSON for the contract (guessed keys, code fence):

```json
{
  "order": {
    "type": "rice-trade",
    "location": "qasim port",
    "date": "31 december",
    "condition": "market tight",
    "quantity": "2 containers",
    "product": "super basmati"
  }
}
```

Fine-tuned Sauda — exact match:

```json
{"lang": "roman-urdu", "buyer_country": "PK", "variety": "Super Basmati", "grade": null, "quantity": 2, "unit": "container", "destination_port": "Port Qasim", "incoterm": "FOB", "deadline": "2026-12-31", "payment": null, "original_message": "assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai.."}
```

## Speed and memory

| Device | Quant | Prompt tok/s | Generation tok/s | RAM |
|---|---|---|---|---|
| Colab T4 (training) | 4-bit LoRA | — | — | 1.47 GiB peak (GPU) |
| Laptop · Ryzen 7 8845HS, Windows CPU | Q4_K_M | 371.9 | 49.3 (smoke 42.8–56.4) | 970 MiB fresh |
| Android / Termux | Q4_K_M | PENDING | PENDING | PENDING |

Measured with llama.cpp b12823 CPU x64, `--ctx-size 2048`, `--n-gpu-layers 0`,
thinking disabled, one 73-token prompt / 119 generated tokens. Smoke test: 4/4
schema-valid (Roman Urdu, Urdu, Chinese, Spanish). Phone inference is still
PENDING (Runbook F), not estimated.

For calibration: the organizer's own headline on the JSON-extractor recipe was
2/10 → 7/10 exact matches in 80 s on a T4 (not Sauda's numbers).

## The app

`app/` is an NSH 0.5 app: one screen, two tabs.

- **Parse:** paste an order → `POST http://127.0.0.1:8080/v1/chat/completions`
  (model: `"sauda"`, temperature 0.2, `response_format: json_object`, thinking
  off) → native card with variety, grade, quantity + unit, port, incoterm,
  deadline, payment and language flag.
- **Reply:** three canned templates — confirm / ask price / propose date — in
  the detected language. Templates, not free generation; missing fields are
  never filled in.
- **Varieties:** static `data/varieties.json` — Pakistani varieties vs Chinese
  japonica/indica, uses for biryani, noodles, paella. No invented market
  statistics.
- **Mock mode:** 4 built-in samples so the UI works before the GGUF exists.

English UI chrome. No RTL layout in v1 (Urdu is message text). No login,
database, RAG, ASR, TTS or camera.

## Reproduce in three commands

```bash
# 1. Data: regenerate and validate (seed 3407, 900/40/60)
python scripts/gen_dataset.py && python scripts/validate_data.py

# 2. Train + export: open notebooks/train_sauda.ipynb in Colab (T4), Run all,
#    upload data/*.jsonl, download Qwen3.5-0.8B.Q4_K_M.gguf and sauda-adapter.zip
#    (eval_sauda.ipynb then writes results/metrics.md)

# 3. Run locally and smoke-test one order per language
bash scripts/run_laptop.sh Qwen3.5-0.8B.Q4_K_M.gguf
bash scripts/smoke.sh          # expects 4/4 valid JSON
```

Windows: `.\scripts\run_laptop.ps1` and `.\scripts\smoke.ps1`. Phone:
`docs/termux-android.md`. App: `cd app && nsh run --target web`.

## Links

- Code: https://github.com/jdecore/sauda-offline
- Model on Hugging Face: https://huggingface.co/jdecore/sauda-qwen3.5-0.8b-rice-trade
  (GGUF + adapter + dataset; **PENDING — create in Runbook D**; adjust username if different)
- Training notebook: `notebooks/train_sauda.ipynb` — upload to https://colab.research.google.com
- Evaluation notebook: `notebooks/eval_sauda.ipynb`
- Showcase entry: `showcase/qwen-local-hackathon-2026/sauda-offline/`
- Sources and dates: `docs/sources.md`
- Demo video: PENDING (Runbook I)

## Honest limitations

1. The training and eval messages are template-composed by the same generator,
   and `eval.jsonl` is held out by prompt, not by domain. The metrics therefore
   measure format learning and slot extraction on Sauda's own phrasing style,
   not open-world generalization to arbitrary WhatsApp traffic. Real exporter
   chats would be the next dataset, and they are not in this repo.
2. Numbers written as words and dates without an explicit day are normalized
   conservatively, so some of those fields stay `null` rather than guessed.
   That is deliberate — an order app should prefer a blank over a wrong quantity.
3. Measured: 4 of 12 Spanish rows flip `buyer_country` between ES and MX. The
   synthetic order often does not state the country, so the label is not
   recoverable from the text. Those rows stay in the score; they are the whole
   difference between 93.3% and 100% all-fields-exact. Real chats that mention
   the destination would not have this ambiguity, but this dataset does.

Inference on the laptop is measured (above). Android/Termux speed and RSS are
PENDING until Runbook F; they are not estimated.

## Sources and dates

Only these sources are used; each claim mirrors a line below. Nothing here is a
market forecast by the author.

| Claim | Source | Date |
|---|---|---|
| PK → CN hybrid non-basmati shipments expected 500–600k t | 2025–26 trade reports cited in the hackathon brief | 2025–26 |
| Spain imported ~$21.4M of Pakistani husked rice in 2025; +43% Jan–Jun 2026 | gtaic.ai | 2025 / Jan–Jun 2026 |
| China–Colombia rice science: Fedearroz + Universidad del Tolima + South China Agricultural University joint rice research center; Ibagué forum | institutional announcements summarized in the hackathon brief | Nov 2026 |
| Mexico's phytosanitary ban on Pakistani rice, under negotiation | Ministry of Commerce Year Book 2024–25 | 2024–25 |
| JazzCash 60M registered customers | official press release | May 2026 |
| Pakistan median age ~21 | UN / Worldometers | 2026 |
| Pakistan is the 4th-largest rice exporter; agriculture ≈24% of GDP, ≈37% of employment | FAO; TDAP | 2024–26 |
| WhatsApp ~52M users in Pakistan; #2 country for WhatsApp Business downloads | WorldPopulationReview; Statista | 2024 / May 2026 |
| Roman Urdu is the most widely adopted texting style in Pakistan | Roman-txt study (Forms and Functions of Roman Urdu Texting) | 2017 |
| Internet shutdowns: Pakistan-administered Kashmir 100+ days from June 2026; Islamabad/Rawalpindi disruption Sep 2026 | Al Jazeera; press reports | Sep 2026 |

## Repo map

```
data/        synthetic train/valid/eval + varieties + manifest
schema/      order.schema.json (the contract)
notebooks/   train_sauda.ipynb, eval_sauda.ipynb (generated by scripts/build_notebooks.py)
app/         NSH 0.5 app (TypeScript/TSX)
scripts/     dataset generator, validator, llama-server runners, smoke tests, bench
docs/        Termux/Android guide, sources
results/     metrics.md (real numbers only)
showcase/    submission entry for the organizer's repo
brain/       decisions log
```

## License

MIT for the code and the synthetic dataset. Qwen3.5-0.8B keeps its own license;
see the model card before redistribution.