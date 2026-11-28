# Sauda — measured results

Measured in the real Colab run `sauda-20261128-015105` on **2026-11-27**.
Source of truth: `results/run.json`, `results/metrics_pre_export.md` and
`results/comparison.json`, produced by `notebooks/train_sauda.ipynb`
(Runbook C). Nothing in this file is typed by hand; no failing row is removed.

## Run

| | |
|---|---|
| Base model | `unsloth/Qwen3.5-0.8B`, 4-bit |
| Adapter | LoRA `r=16`, `alpha=16`, 2 epochs, batch 2 × grad-accum 4 |
| GPU | NVIDIA **Tesla T4** (15.6 GB) |
| Training time | **577.3 s** (9 min 37 s) |
| Peak allocated VRAM | **1.47 GiB** |
| Train loss | **0.3211** |
| Decoding | greedy (temperature 0), thinking disabled |
| Eval set | `data/eval.jsonl`, **60** rows, disjoint from train/valid |
| Stack | Unsloth 2026.11.12 · torch 2.14.1+cu130 · transformers 5.2.0 · trl 0.22.2 · peft 0.21.2 |
| GGUF | `Qwen3.5-0.8B.Q4_K_M.gguf`, **547,308,512 bytes** (547 MB / 522 MiB) |

## Held-out results (all 60 orders)

| Metric | Base | Fine-tuned |
|---|---|---|
| JSON valid | 0.0% | **100.0%** |
| All fields exact | 0.0% | **93.3%** |
| Field micro-F1 | 7.9 | **99.1** |

### Per language

| Language | Rows | JSON valid (base → tuned) | All fields exact (base → tuned) | Micro-F1 (base → tuned) |
|---|---:|---:|---:|---:|
| roman-urdu | 24 | 0.0% → 100.0% | 0.0% → **100.0%** | 5.0 → **100.0** |
| urdu | 12 | 0.0% → 100.0% | 0.0% → **100.0%** | 8.0 → **100.0** |
| zh | 12 | 0.0% → 100.0% | 0.0% → **100.0%** | 13.2 → **100.0** |
| es | 12 | 0.0% → 100.0% | 0.0% → **66.7%** | 3.9 → **95.9** |

The Spanish gap is **only `buyer_country`**: 4 of 12 rows flip between `ES` and
`MX`. Every other Spanish field is correct. The synthetic order often does not
state the country, so Spain vs Mexico is genuinely ambiguous for those rows; they
stay in the metric. This is also the entire difference between 93.3% and 100%
all-fields-exact overall.

### Per field accuracy

| Field | Base | Fine-tuned |
|---|---:|---:|
| lang | 0.0% | 100.0% |
| buyer_country | 0.0% | 93.3% |
| variety | 8.3% | 100.0% |
| grade | 43.3% | 100.0% |
| quantity | 28.3% | 100.0% |
| unit | 18.3% | 100.0% |
| destination_port | 46.7% | 100.0% |
| incoterm | 43.3% | 100.0% |
| deadline | 33.3% | 100.0% |
| payment | 28.3% | 100.0% |

## Before and after (real outputs, held-out prompt)

Prompt — row 5 of `data/eval.jsonl` (not in train/valid):

```
assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai..
```

Reference:

```json
{"lang": "roman-urdu", "buyer_country": "PK", "variety": "Super Basmati", "grade": null, "quantity": 2, "unit": "container", "destination_port": "Port Qasim", "incoterm": "FOB", "deadline": "2026-12-31", "payment": null, "original_message": "assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai.."}
```

Base Qwen3.5-0.8B (invalid: no schema keys, wraps a guessed order in a code fence):

````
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
````

Fine-tuned Sauda (exact match):

```json
{"lang": "roman-urdu", "buyer_country": "PK", "variety": "Super Basmati", "grade": null, "quantity": 2, "unit": "container", "destination_port": "Port Qasim", "incoterm": "FOB", "deadline": "2026-12-31", "payment": null, "original_message": "assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak market tight hai.."}
```

## Speed and memory

| Device | Quant | Prompt tok/s | Generation tok/s | RSS |
|---|---|---|---|---|
| Colab T4 (training) | 4-bit LoRA | — | — | 1.47 GiB peak (GPU) |
| Laptop AMD Ryzen 7 8845HS, Windows, CPU build | Q4_K_M | **371.9** | **49.3** | **970 MiB** fresh; 1.24 GiB after repeated requests |
| Android / Termux | Q4_K_M | PENDING | PENDING | PENDING |

Laptop details: llama.cpp **b12823** CPU x64 build, `--ctx-size 2048`,
`--n-gpu-layers 0`, thinking disabled. Fresh server, one 73-token prompt,
119 generated tokens. The 4-order smoke run generated at **42.8–56.4 tok/s**
(median ~48). RSS is the Windows working set; it grows with the prompt cache.

Laptop smoke test, real output (4/4 schema-valid):

| Lang | Variety | Quantity | Unit |
|---|---|---|---|
| roman-urdu | 1121 steam | 500 | bori |
| urdu | KSK-133 | 1000 | bori |
| zh | IRRI-6 | 2 | container |
| es | Super Basmati | 25 | MT |

**Inference on Android/Termux is still not measured** (Runbook F). It will be
filled from the same `scripts/smoke.sh`, not estimated.

## Artifacts

- `results/run.json` — settings, package versions, timings, scores, GGUF metadata.
- `results/metrics_pre_export.md` — the notebook's own report (including the
  first held-out Chinese row).
- `results/comparison.json` — all 60 prompts with reference, base and fine-tuned
  outputs, used to recompute every number above.
- Adapter: `sauda-adapter.zip` (downloaded, not committed: 26 MB).
- GGUF: `Qwen3.5-0.8B.Q4_K_M.gguf`, 547,308,512 bytes, verified in
  `Downloads` and hard-linked to `models/` (gitignored).
