# Run Sauda on Android (APK + Termux, fully offline)

Target: a mid-range Android phone, **airplane mode on**, 547 MB Q4_K_M model,
no account, no cloud. The installed **NSH APK** talks to `llama-server` on
`127.0.0.1:8080`, both on the same phone.

Two pieces, both on the phone:

| Piece | What it is | Where it comes from |
|---|---|---|
| `Sauda.apk` | the NSH app (arm64-v8a + armeabi-v7a, debug-signed) | `nsh package --target android` on the laptop, copied to the phone |
| `llama-server` | the model engine, compiled in Termux | this guide, step 2 |

If the llama.cpp build fails after 45 minutes, use the fallback at the bottom:
model on the laptop + the same APK (or phone browser) over a Wi-Fi router with
**no internet**. That still satisfies "no network leaves the room", but the
stronger demo is the phone-only one.

---

## 1. Install Termux (not the Play Store build)

1. Open **F-Droid** (<https://f-droid.org>) in the phone browser.
2. Install F-Droid, then search **Termux** and install it.
   The Play Store version is outdated and its packages break.
3. Open Termux and allow notifications if asked (keeps the process alive).

## 2. Build llama.cpp on the phone

```bash
pkg update -y && pkg upgrade -y
pkg install git cmake clang make python curl -y

git clone --depth 1 https://github.com/ggml-org/llama.cpp
cd llama.cpp
cmake -B build -DGGML_NATIVE=ON -DLLAMA_CURL=OFF
cmake --build build -j4 --target llama-server
```

- The build takes roughly **15–40 minutes** on a phone. Keep the screen on and
  Termux in the foreground; Android may kill background builds.
- `-DLLAMA_CURL=OFF` avoids a libcurl dependency; download the model with
  `curl` yourself in the next step.
- If the build runs out of memory, retry with `-j2`.

Check it exists:

```bash
./build/bin/llama-server --version
```

## 3. Download the model once

With internet **on** (this is the only download):

```bash
mkdir -p ~/sauda && cd ~/sauda
curl -L -o Qwen3.5-0.8B.Q4_K_M.gguf \
  "https://huggingface.co/YOUR-USER/sauda-qwen3.5-0.8b-rice-trade/resolve/main/Qwen3.5-0.8B.Q4_K_M.gguf"
ls -l Qwen3.5-0.8B.Q4_K_M.gguf    # 547308512 bytes
```

Replace `YOUR-USER` with the real Hugging Face account (Runbook D).

## 4. Start the model

```bash
cd ~/llama.cpp
./build/bin/llama-server \
  -m ~/sauda/Qwen3.5-0.8B.Q4_K_M.gguf \
  --host 127.0.0.1 --port 8080 \
  --ctx-size 1024 \
  --threads 4 \
  --jinja \
  --cors-origins '*' \
  --chat-template-kwargs '{"enable_thinking":false}'
```

Notes:
- `--ctx-size 1024` is enough for one WhatsApp order plus the JSON answer and
  keeps RAM low. Raise it only if you paste very long messages.
- `--threads 4`: use the number of **performance** cores. More threads on a
  phone usually makes it slower and hotter.
- `--jinja` makes llama.cpp use the model's own Qwen chat template, so
  `enable_thinking=false` is actually honored.
- `--host 127.0.0.1` is deliberate: the server is reachable only from the phone.

First token can take a few seconds; a 20–60 token JSON answer typically takes
2–10 seconds on a phone. Exact numbers go in `results/metrics.md` from a real run.

## 5. Test without any app

Open the phone browser at <http://127.0.0.1:8080>, or from Termux in a second
session:

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"sauda","messages":[
      {"role":"system","content":"You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values."},
      {"role":"user","content":"salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC"}],
      "temperature":0.2,"max_tokens":400,
      "chat_template_kwargs":{"enable_thinking":false}}'
```

Expect one `choices[0].message.content` string that parses as the 11-key order
JSON.

## 6. Serve the Sauda web app on the phone

Build the web package once on the laptop (or on the phone if nsh is installed):

```bash
cd app
nsh package --target web        # writes app/.nsh/out/Sauda/
```

Copy that folder to the phone (USB, `scp`, or `adb push`), then in Termux:

```bash
cd ~/Sauda
python -m http.server 8790 --bind 127.0.0.1
```

Open <http://127.0.0.1:8790>. In **Settings**:

- turn **Mock mode** off,
- leave the base URL at `http://127.0.0.1:8080`.

Paste an order, press **Parse**, and the native card + three reply buttons
appear. Everything runs on the phone: the browser fetch never leaves
`127.0.0.1`.

## 7. Airplane-mode checklist (the demo)

- [ ] Wi-Fi **off**, mobile data **off**, airplane mode **ON**.
- [ ] `llama-server` running in Termux on `127.0.0.1:8080`.
- [ ] `python -m http.server` running on `127.0.0.1:8790` (or open the app as
      an installed NSH app with no server).
- [ ] Phone browser opens the app and **Parse** returns a card for:
      Roman Urdu, اردو, 中文, Español.
- [ ] One reply button copies the right template in the sender's language.
- [ ] Show the notification shade: airplane mode icon visible, no Wi-Fi.
- [ ] Record the screen (built-in recorder) for the demo video.

## Fallback: laptop model, phone browser, no internet

If the Termux build is stuck (log it in `BLOCKERS.md`):

1. On the laptop: `bash scripts/run_laptop.ps1` (or `run_laptop.sh`) with
   `--host 0.0.0.0`.
2. Join the phone and laptop to the **same Wi-Fi router that has no internet**
   (or a phone hotspot with mobile data off).
3. Find the laptop IP: `ipconfig` (Windows) / `ifconfig` (macOS, Linux).
4. In the phone browser open `http://<laptop-ip>:8790`, set the base URL in
   Settings to `http://<laptop-ip>:8080`.
5. Turn mobile data off and confirm the router's WAN light is off. The demo is
   still "no internet", but say so honestly in the video.

Security: `--host 0.0.0.0` exposes the model to everyone on that network. Use
it only on a private hotspot/router, never on public Wi-Fi, and stop the server
when done.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `llama-server: command not found` | Run it as `./build/bin/llama-server` from the llama.cpp folder, or add `build/bin` to `PATH`. |
| Killed during build | Use `-j2`, close other apps, keep Termux in the foreground. |
| Out of memory at load | Close apps; use `--ctx-size 512`; keep the Q4_K_M quant (don't use Q8). |
| App says "Cannot reach …" | Check the server is on `127.0.0.1:8080` and Termux still runs; battery optimization may have killed it. |
| Browser blocks the request | Serve the app from `127.0.0.1:8790` (not `file://`). Current llama.cpp allows CORS from any origin by default; older builds: add `--cors-origins "*"`. |
| Model answers with thinking text | Make sure `--jinja` is present and the `--chat-template-kwargs` value is exactly `{"enable_thinking":false}`. |
