# Notebooks

| Notebook | Purpose | Needs |
|---|---|---|
| `train_sauda.ipynb` | LoRA fine-tune Qwen3.5-0.8B, evaluate base vs tuned, export Q4_K_M GGUF, download evidence | T4 GPU, `train.jsonl` + `valid.jsonl` + `eval.jsonl` |
| `eval_sauda.ipynb` | Re-run the base vs adapter comparison and write `results/metrics.md` | T4 GPU, `eval.jsonl` + `sauda-adapter.zip` |

Both are generated from `scripts/build_notebooks.py` (edit there, then
`python scripts/build_notebooks.py`).

## Runbook C (Colab)

1. <https://colab.research.google.com> -> File -> Upload notebook -> `train_sauda.ipynb`
2. Runtime -> Change runtime type -> **T4 GPU** -> Save
3. Runtime -> **Run all** (Ctrl+F9)
4. When asked, upload the three files from `sauda-offline/data/`
5. If the GGUF cell fails, run the fallback cell (merge -> convert -> quantize)
6. Download `sauda.Q4_K_M.gguf`, `sauda-adapter.zip`, `run-evidence.zip`

Expected: 2 epochs, ~15-25 minutes on a free T4, ~0.58 GB GGUF.

## Runbook H (numbers)

1. Upload `eval_sauda.ipynb` to Colab (T4), Run all, upload `eval.jsonl` + `sauda-adapter.zip`
2. Copy the downloaded `metrics.md` to `results/metrics.md` in the repo
3. Run `bash scripts/bench_gguf.sh sauda-q4_k_m.gguf` on the laptop (and phone) and paste
   the tok/s + RSS into `results/metrics.md`

No metric in this repo is written by hand: every number must come from a notebook or a
benchmark run, and failures stay in the table.
