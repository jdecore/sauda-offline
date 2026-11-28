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
- [x] `results/metrics.md` contains **real** numbers from run `sauda-20261128-015105`
  (training + 60-order eval; evidence in `results/run.json` and `comparison.json`)
- [x] GGUF present: `models/Qwen3.5-0.8B.Q4_K_M.gguf` (547,308,512 bytes, matches
  `run.json`); laptop smoke test **4/4** at 49.3 tok/s
- [ ] `showcase/qwen-local-hackathon-2026/sauda-offline/model.yaml`:
  - [ ] `model_link` = public Hugging Face repo (Runbook D)
  - [ ] `demo_video` = public LinkedIn/X post URL (after section 1.3)
  - [x] `before_after.prompt/base_output/finetuned_output` = real captured outputs
  - [ ] `hardware_tested` = phone pending; T4 + laptop already included
- [x] Showcase `README.md` before/after + metrics tables updated from the same run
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

### 1.1 Colab - train + export (DONE 2026-11-27) ⚡ critical path

Completed in run `sauda-20261128-015105`: 577.3 s on a Tesla T4, 1.47 GiB peak,
100% JSON-valid / 93.3% all-fields-exact / 99.1 micro-F1 on the 60 held-out
orders. `sauda-adapter.zip` and `run-evidence.zip` are in `Downloads`.

**Still missing locally:** `Qwen3.5-0.8B.Q4_K_M.gguf` (547 MB). Re-run cell 15 in
the Colab tab, or download it from the Colab file browser
(`/content/finetune-runs/sauda-*/gguf_gguf/`). Re-running "Run all" is not needed.

1. If the Colab runtime is gone, re-upload `notebooks/train_sauda.ipynb` and Run all.
2. Runtime → Change runtime type → **T4 GPU** → Save.
3. When asked, upload `data/train.jsonl`, `data/valid.jsonl`, `data/eval.jsonl`.
4. Download `Qwen3.5-0.8B.Q4_K_M.gguf`, `sauda-adapter.zip`, `run-evidence.zip`.

✅ You should have a ~547 MB GGUF on disk.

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

### 1.4 Laptop — DONE 2026-11-27

Ran with llama.cpp **b12823** CPU x64 and `--n-gpu-layers 0` on an AMD Ryzen 7
8845HS (Windows, 8C/16T): **4/4 schema-valid** smoke orders, 49.3 tok/s
generation (smoke 42.8–56.4), 371.9 prompt tok/s, 970 MiB RSS fresh, 1.24 GiB
after repeated requests. Numbers are in `results/metrics.md`, `README.md` and the
showcase.

To reproduce:

1. llama.cpp: `tools\llama-b12823\llama-server.exe` is already downloaded; or use
   the release zip from <https://github.com/ggml-org/llama.cpp/releases>.
2. From the repo root:
   `.\scripts\run_laptop.ps1 -Model models\Qwen3.5-0.8B.Q4_K_M.gguf`
3. `.\scripts\smoke.ps1` → **4/4 valid JSON** (it now sends the body as UTF-8;
   Windows PowerShell 5.1 used to mangle Urdu/Chinese).
4. `bash scripts/bench_gguf.sh Qwen3.5-0.8B.Q4_K_M.gguf` for tok/s + RSS.

### 1.5 Phone — the milestone (45–60 min)

Follow [`docs/termux-android.md`](docs/termux-android.md). The short version:

1. Install **Termux from F-Droid** (not Play Store).
2. `pkg update -y && pkg install git cmake clang make python curl -y`
3. Clone and build llama.cpp; `cmake --build build -j4 --target llama-server`.
4. `curl -L -o Qwen3.5-0.8B.Q4_K_M.gguf` from the HF repo.
5. Run `llama-server -m Qwen3.5-0.8B.Q4_K_M.gguf --host 127.0.0.1 --port 8080
   --ctx-size 1024 --jinja --chat-template-kwargs '{"enable_thinking":false}'`.
6. Open the phone browser at `127.0.0.1:8080`, then the Sauda web app (or the
   packaged build served by `python -m http.server 8790 --bind 127.0.0.1`).
7. **AIRPLANE MODE ON**, repeat one order per language.

🛟 If the build fails >45 min: laptop model + phone browser over a private Wi-Fi
router with no internet. Still valid, but say it honestly in the video.

### 1.6 Numbers — already done for training/eval

1. **Done:** run `sauda-20261128-015105` measured base vs adapter on the 60
   held-out orders, and 1.4 measured laptop tok/s + RSS. `results/metrics.md`,
   `results/run.json`, `results/comparison.json` and the showcase tables hold
   those numbers.
2. **Remaining:** phone tok/s + RSS from 1.5 → `results/metrics.md`,
   `README.md` and the showcase `README.md`.
3. Re-run the validator; it should fail only on `model_link` and `demo_video`
   until Runbooks D/I fill them, then print `"passed": true` and `git push`.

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

The entry **still does not pass**, but only because two human artifacts are
missing. `before_after` is now real and schema-valid. With `model_link: ''` and
`demo_video: ''`, the schema rejects exactly:

- `demo_video` must be an HTTPS URL for event `qwen-local-hackathon-2026`
- `model_link` must be a public Hugging Face/ModelScope URL when `method: lora`

Do not replace them with examples or with another project's URLs. Once Runbooks
D and I produce the public Hugging Face repo and the public demo post, the agent
fills both and the validator must print `"passed": true`.
