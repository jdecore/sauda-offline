# Sauda — measured results

> **Status: NOT YET MEASURED.**
> This file is filled only by `notebooks/eval_sauda.ipynb` (Runbook H) and by a real
> `scripts/bench_gguf.sh` / `smoke.ps1` run. Until then, the tables below stay empty on
> purpose. No number in this repository is written by hand, and no failure is filtered out.

## What will be measured

- **Training**: `notebooks/train_sauda.ipynb` on a free Colab T4, 2 epochs.
- **Comparison**: base Qwen3.5-0.8B (4-bit) vs the LoRA adapter, greedy decoding
  (temperature 0), on the 60 orders in `data/eval.jsonl` that are disjoint from
  train/valid. Metrics: JSON validity %, all-fields-exact %, field-level micro-F1
  (after normalizing numbers, units and case), per language.
- **Speed/RAM**: `llama-server` timings (prompt/predicted tok/s) and process RSS on
  the laptop and on the phone, plus one real order per language from `scripts/smoke.sh`.

## Held-out results

| Metric | Base | Fine-tuned |
|---|---|---|
| JSON valid | — | — |
| All fields exact | — | — |
| Field micro-F1 | — | — |

### Per language (field micro-F1)

| Language | Base | Fine-tuned |
|---|---|---|
| roman-urdu | — | — |
| urdu | — | — |
| zh | — | — |
| es | — | — |

## Speed and memory

| Device | Quant | Prompt tok/s | Generation tok/s | RSS |
|---|---|---|---|---|
| Laptop (CPU) | Q4_K_M | — | — | — |
| Android / Termux | Q4_K_M | — | — | — |

## How this file gets filled

1. Colab: upload `eval_sauda.ipynb`, choose T4, Run all, upload `data/eval.jsonl` and
   `sauda-adapter.zip`, download `metrics.md`, replace this file with it.
2. Laptop: `bash scripts/bench_gguf.sh sauda-q4_k_m.gguf` (or run
   `scripts/run_laptop.ps1` + `scripts/smoke.ps1`) and paste the reported numbers.
3. Phone: run the same request in `docs/termux-android.md` and note tok/s + RSS.

Then update `README.md` and `showcase/qwen-local-hackathon-2026/sauda-offline/`
with the same numbers. If they are modest, say so: the organizer's own headline
was 2/10 → 7/10 exact matches in 80 s on a T4.
