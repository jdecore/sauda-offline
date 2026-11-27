# Sauda Offline — brainstorm

- Parser de pedidos de arroz por WhatsApp, offline, en el celular.
- Idiomas: roman urdu, urdu, chino, español (España real, México emergente).
- Modelo: Qwen3.5-0.8B, LoRA, GGUF Q4_K_M, llama.cpp + Termux. App: NSH (fallback PWA).
- Triángulo: PK vende grano, CN compra y comparte ciencia (Tolima), CO construye.
- [pega aquí ideas de tu video]

## Decisions (agent log)

- 2026-11-26 — `SPEC.md.txt` is the canonical spec. Appendices A–E absent; Appendix A/B
  derived from the organizer's `showcase/_template/`, C is `docs/linkedin-draft.md`,
  D is this file, E is the prompt in `SUBMIT.md`.
- Dataset: 900 train / 40 valid / 60 eval, exact 40·20·20·20 language mix, 100% synthetic,
  generator in `scripts/gen_dataset.py` (seed 3407), validator `scripts/validate_data.py`.
- `buyer_country` mapping: roman-urdu/urdu → PK, zh → CN, es → ES (3/4) or MX (1/4).
  Mexican orders always have `destination_port: null` because the fixed port vocabulary
  has no Mexican port; we never invent one.
- NSH 0.5.0 is installed locally (`nsh --version` = 0.5.0). App lives in `app/`,
  web target is the demo surface because it opens in a phone browser next to Termux.
- No paid APIs, no ASR/TTS, no RTL in v1, UI chrome in English.
- `nsh.dev` docs are fetched at build time (`notebooks`/README note the exact pages), not guessed.
