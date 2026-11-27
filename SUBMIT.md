# SUBMIT — Sauda Offline

Deadline: **Sat 28 Nov 2026, 23:59 PKT = 13:59 Colombia = 18:59 UTC.**
Missing any one of **post → PR → form** means not submitted.

This file is the ordered checklist for the human steps. The agent must finish
everything in section 0 first; then the human runs section 1.

---

## 0. Agent pre-flight (must be true before recording)

- [ ] `python scripts/validate_data.py` → `OK: 100% schema-valid, splits disjoint`
- [ ] `cd app && nsh test` → 5/5 pass; `nsh check` clean; `nsh package --target web` builds
- [ ] `notebooks/train_sauda.ipynb` and `eval_sauda.ipynb` open in Colab without edits
- [ ] `results/metrics.md` contains **real** numbers (not placeholders)
- [ ] `showcase/qwen-local-hackathon-2026/sauda-offline/model.yaml`:
  - `model_link` = public Hugging Face repo
  - `demo_video` = public LinkedIn/X post URL (after section 1.3)
  - `before_after.prompt/base_output/finetuned_output` = real captured outputs
  - `hardware_tested` = real devices
- [ ] Showcase `README.md` before/after + metrics tables updated from the same run
- [ ] `git push` to <https://github.com/jdecore/sauda-offline> (public)
- [ ] Hugging Face repo opens in incognito without login

**Validator** (run from the `finetune-anywhere` clone, after copying this entry
into it — the PR only changes those two files):

```powershell
copy-item -Recurse `
  C:\Users\jenri\Videos\sauda-offline\showcase\qwen-local-hackathon-2026\sauda-offline `
  C:\Users\jenri\Videos\finetune-anywhere\showcase\qwen-local-hackathon-2026\ -Force

cd C:\Users\jenri\Videos\finetune-anywhere
python scripts\validate_showcase.py `
  --root . `
  --changed-json C:\Users\jenri\Videos\sauda-offline\scripts\showcase_changed.json `
  --created-at 2026-11-28T12:00:00Z `
  --output C:\Users\jenri\AppData\Local\Temp\sauda-showcase-results.json
```

It must print `"passed": true`. Add `--check-urls` only after the HF repo and the
LinkedIn post are public; it performs HEAD requests.

---

## 1. HUMAN RUNBOOK (in order)

### 1.1 Colab — train + export (30–40 min) ⚡ critical path

1. <https://colab.research.google.com> → File → Upload notebook →
   `notebooks/train_sauda.ipynb` (from this repo, `git pull` first).
2. Runtime → Change runtime type → **T4 GPU** → Save.
3. Runtime → **Run all**.
4. When asked, upload `data/train.jsonl`, `data/valid.jsonl`, `data/eval.jsonl`.
5. If the GGUF cell fails, run the fallback cell (merge → convert → quantize).
6. Download `sauda.Q4_K_M.gguf`, `sauda-adapter.zip`, `run-evidence.zip`.

✅ You should have a ~0.58 GB GGUF on disk.

### 1.2 Hugging Face (20 min)

1. <https://huggingface.co/join> → verify email.
2. <https://huggingface.co/new> → Model → name
   `sauda-qwen3.5-0.8b-rice-trade` → **Public**.
3. Add file → Upload files → GGUF + adapter zip + `data/train.jsonl` +
   `data/eval.jsonl` + `data/varieties.json` → Commit.
4. Open the repo in an incognito window: it must work without login.

✅ Copy the URL → `model_link` in `model.yaml` and the showcase README.

### 1.3 Record the demo (2:00–2:30)

Follow [`VIDEO_SCRIPT.md`](VIDEO_SCRIPT.md). Phone screen, airplane mode ON,
3 orders, cards, replies, real metrics, links. Spanish narration + English subs.

Then publish the post (draft below) on LinkedIn **or** X, tag
**@Junaid Shaukat** and **@Qwen Pakistan**, include **#QwenLocalHackathon**.
Copy the public post URL.

✅ Paste it into `demo_video` in `model.yaml`.

### 1.4 Laptop (30 min)

1. llama.cpp: macOS `brew install llama.cpp`; Windows: release zip
   `...bin-win-cpu-x64.zip` from <https://github.com/ggml-org/llama.cpp/releases>;
   Linux: build it.
2. From the repo root:
   `.\scripts\run_laptop.ps1 -Model path\to\sauda-q4_k_m.gguf`
   (or `bash scripts/run_laptop.sh path/to/sauda-q4_k_m.gguf`).
3. Check `http://127.0.0.1:8080` in the browser; paste one Roman Urdu order.
4. `.\scripts\smoke.ps1` (or `bash scripts/smoke.sh`) → **4/4 valid JSON**.
5. Run `bash scripts/bench_gguf.sh sauda-q4_k_m.gguf` and paste tok/s + RSS into
   `results/metrics.md`.

### 1.5 Phone — the milestone (45–60 min)

Follow [`docs/termux-android.md`](docs/termux-android.md). The short version:

1. Install **Termux from F-Droid** (not Play Store).
2. `pkg update -y && pkg install git cmake clang make python curl -y`
3. Clone and build llama.cpp; `cmake --build build -j4 --target llama-server`.
4. `curl -L -o sauda.gguf` from the HF repo.
5. Run `llama-server -m sauda.gguf --host 127.0.0.1 --port 8080 --ctx-size 1024
   --jinja --chat-template-kwargs '{"enable_thinking":false}'`.
6. Open the phone browser at `127.0.0.1:8080`, then the Sauda web app (or the
   packaged build served by `python -m http.server 8790 --bind 127.0.0.1`).
7. **AIRPLANE MODE ON**, repeat one order per language.

🛟 If the build fails >45 min: laptop model + phone browser over a private Wi-Fi
router with no internet. Still valid, but say it honestly in the video.

### 1.6 Numbers (1 h)

1. Upload `notebooks/eval_sauda.ipynb` to Colab (T4) → Run all → upload
   `data/eval.jsonl` + `sauda-adapter.zip` → download `metrics.md`.
2. Replace `results/metrics.md` with it (real numbers only).
3. Update `README.md` and the showcase `README.md` tables + before/after with the
   same outputs.
4. Add laptop/phone tok/s and RSS from 1.4/1.5.
5. Re-run the validator until `"passed": true`, then `git push`.

### 1.7 Submit (order matters)

1. **Post** the demo publicly (LinkedIn/X) with tags + `#QwenLocalHackathon`.
   Copy the post URL.
2. **PR** to <https://github.com/junaiddshaukat/finetune-anywhere>:
   - Add file → Create new file → exact path
     `showcase/qwen-local-hackathon-2026/sauda-offline/model.yaml`
   - Paste the filled `model.yaml` → Commit → "Create a new branch" → Propose.
   - In **your fork**, same branch: add
     `showcase/qwen-local-hackathon-2026/sauda-offline/README.md` → commit →
     "Compare & pull request" → Create PR.
   - Copy the PR URL.
3. **Form**: <https://forms.gle/YXAUgFyoJ8TstaGeA> → PR URL + post URL + HF +
   repo → Submit (solo team: only you).
4. **Triple check**: PR open and public, post public with both tags, form sent.
   Take screenshots.

Deadline **13:59 Colombia**. PR + post + form = submitted.

---

## LinkedIn draft (Appendix C)

> El arroz no se negocia en un formulario. Se negocia en WhatsApp.
>
> Para el **Qwen Local Hackathon** construí **Sauda Offline**: un Qwen3.5-0.8B
> afinado con LoRA que convierte pedidos desordenados en roman urdu, urdu, 中文 y
> español en JSON estricto, y corre **100% offline** en un portátil y en un
> Android con llama.cpp. Sin nube, sin cuenta, sin API. Modo avión activado.
>
> El detalle que más importa: si el mensaje no dice el dato, el campo queda nulo.
> El modelo no inventa una cantidad ni un puerto. La app dibuja la tarjeta del
> pedido y propone tres respuestas en el idioma del cliente.
>
> El modelo cuantizado pesa ~0.58 GB. El código, el dataset sintético (1000
> pedidos, 4 idiomas) y los cuadernos de Colab están abiertos.
>
> Historia del arroz: Pakistán vende grano a China y España; China comparte
> ciencia del arroz con Colombia en el Tolima; y este proyecto se construyó desde
> Colombia. Tres países, tres roles, sin inventar comercio que no existe.
>
> 🔗 github.com/jdecore/sauda-offline
> 🤗 huggingface.co/YOUR-USER/sauda-qwen3.5-0.8b-rice-trade
>
> @Junaid Shaukat @Qwen Pakistan #QwenLocalHackathon
>
> (English below)
>
> Rice trade does not happen in a form. It happens on WhatsApp. Sauda Offline is a
> LoRA-tuned Qwen3.5-0.8B that turns messy rice orders (Roman Urdu, Urdu, Chinese,
> Spanish) into strict JSON and runs fully offline on a laptop and an Android via
> llama.cpp. If the message does not say it, the field stays null. Code, synthetic
> data and Colab notebooks are open.

**Tagging notes**: type `@` and pick the real profiles for **Junaid Shaukat** and
**Qwen Pakistan**; a plain text `@` is not a tag. Keep the post public. If you post
on X instead, the same text works but split into a thread (hook / demo / numbers /
links) and keep the tags + hashtag in the first post.

---

## Current validator status (honest)

The entry intentionally **does not pass yet**. With `model_link: ''`,
`demo_video: ''` and empty `before_after`, the schema rejects it:

- `demo_video` must be an HTTPS URL for event `qwen-local-hackathon-2026`
- `model_link` must be a public Hugging Face/ModelScope URL when `method: lora`
- `before_after.prompt`, `base_output`, `finetuned_output` must be non-empty

These are the three real artifacts that only a human run can produce. Do not
replace them with examples or with another project's numbers. Once 1.1–1.6 are
done, the agent fills them and the validator must print `"passed": true`.
