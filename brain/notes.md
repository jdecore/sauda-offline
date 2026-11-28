# Sauda Offline — brainstorm

- Parser de pedidos de arroz por WhatsApp, offline, en el celular.
- Idiomas: roman urdu, urdu, chino, español (España real, México emergente).
- Modelo: Qwen3.5-0.8B, LoRA, GGUF Q4_K_M, llama.cpp + Termux. App: NSH (fallback PWA).
- Triángulo: PK vende grano, CN compra y comparte ciencia (Tolima), CO construye.
- [pega aquí ideas de tu video]

## Decisions (agent log)

- 2026-11-26 — `SPEC.md.txt` is the canonical spec. Appendices A–E absent; Appendix A/B
  derived from the organizer's `showcase/_template/`, C is the LinkedIn draft in `SUBMIT.md`,
  D is this file, E is the agent prompt in `SUBMIT.md`.
- Dataset: 900 train / 40 valid / 60 eval, exact 40·20·20·20 language mix, 100% synthetic,
  generator in `scripts/gen_dataset.py` (seed 3407), validator `scripts/validate_data.py`.
- `buyer_country` mapping: roman-urdu/urdu → PK, zh → CN, es → ES (3/4) or MX (1/4).
  Mexican orders always have `destination_port: null` because the fixed port vocabulary
  has no Mexican port; we never invent one.
- NSH 0.5.0 is installed locally (`nsh --version` = 0.5.0). App lives in `app/`,
  web target is the demo surface because it opens in a phone browser next to Termux.
- No paid APIs, no ASR/TTS, no RTL in v1, UI chrome in English.
- `nsh.dev` docs are fetched at build time (`notebooks`/README note the exact pages), not guessed.
- 2026-11-26 — NSH 0.5 has no `Each`/`For` primitive; lists are plain `.map()` arrays in
  JSX. `Scroll` uses `contentClass` (not a child wrapper). Tests use `nsh/test`
  (`open`, `press`, `type`, `waitFor`, network stubs), not React Testing Library.
- 2026-11-26 — llama.cpp CORS: recent builds default `--cors-origins *`; scripts pass it
  explicitly plus `--jinja` so `enable_thinking=false` is honored by the Qwen template.
- 2026-11-26 — Showcase entry is honest-but-incomplete while human artifacts are missing.
  As of 2026-11-27 the validator fails only on `model_link` (HF) and `demo_video`
  (public post); `before_after` is real. Never fill the two URLs with drafts.
- 2026-11-26 — App's `data/varieties.json` is a bundle-local copy of `../data/varieties.json`
  because the NSH bundler only resolves files inside `app/`.
- 2026-11-27 — Colab error: Unsloth refused Qwen3.5 on `transformers==4.57.6`; Qwen3.5
  needs v5 (`>=5.2.0`). Install order updated to Unsloth's Qwen3.5 recipe:
  unsloth/zoo (`--no-deps`) → `transformers==5.2.0` → `trl==0.22.2` (`--no-deps`) →
  kernels → torchao. `huggingface_hub>=1.3.0` because transformers 5.2.0 requires it;
  `datasets==4.3.0` accepts hub `<2`. L4 GPU works, not only T4.
- 2026-11-27 — Next Colab error: `load_image` got the chat prompt ("Incorrect padding").
  Transformers 5 returns Qwen3.5 via a multimodal Processor, so `tokenizer(text, ...)`
  lands in `images=`. Both notebooks now unwrap
  `tokenizer = getattr(tokenizer, "tokenizer", tokenizer)` right after model load and
  call `tokenizer(text=text, ...)` in `answer()`. Text-only model, so no vision path.
- 2026-11-27 — Training + eval completed in Colab run `sauda-20261128-015105`:
  Tesla T4, 577.3 s, 1.47 GiB peak, train loss 0.3211; 60 held-out orders:
  JSON valid 0→100%, all-fields exact 0→93.3%, micro-F1 7.9→99.1. Per language:
  roman-urdu/urdu/zh 100% exact, es 66.7% (only `buyer_country` ES↔MX on 4 rows
  whose text does not state the country). `results/` holds run.json,
  comparison.json, metrics_pre_export.md; `results/metrics.md` is written from them.
- 2026-11-27 — GGUF exported as `Qwen3.5-0.8B.Q4_K_M.gguf` (547,308,512 bytes,
  522 MiB); found later in Downloads as `Qwen3.5-0.8B.Q4_K_M (1).gguf` and
  hard-linked to gitignored `models/`. Phone run still pending.
- 2026-11-27 — Laptop run (llama.cpp b12823 CPU x64, Ryzen 7 8845HS, ctx 2048,
  ngl 0): smoke **4/4** schema-valid; 49.3 tok/s generation (42.8–56.4 in smoke),
  371.9 prompt tok/s, 970 MiB RSS fresh. Bug found and fixed in `smoke.ps1`:
  Windows PowerShell 5.1 sends a string body in legacy ANSI, so Urdu/Chinese
  became `?` and the model misread `lang`; now the body is UTF-8 bytes with
  `charset=utf-8`. `run_laptop.*` defaults now use the real GGUF filename and
  `ngl=0` for CPU builds.
