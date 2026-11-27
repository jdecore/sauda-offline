# Sauda app (NSH)

One screen, two tabs. English UI chrome; message text can be Roman Urdu, اردو,
中文 or Español (no RTL layout in v1).

Built with **NSH 0.5.0** (`nsh init app --template ts`). The web target is the
primary demo; the same code runs in the native desktop host.

## Run

```bash
cd app
nsh test                  # 5 headless tests, no model needed
nsh check                 # TypeScript check
nsh run --target web      # dev server, prints the URL (127.0.0.1:8790)
nsh package --target web  # static build in .nsh/out/Sauda/
```

The web dev server and the packaged app are different origins from
`llama-server` (`:8080`), so the server must send CORS headers. Current
llama.cpp allows any origin by default; older builds need
`--cors-origins "*"`. `scripts/run_laptop.sh` / `run_laptop.ps1` pass it.

## How it talks to the model

`lib/api.ts` sends one `POST /v1/chat/completions`:

- `model: "sauda"`
- system prompt from `lib/order.ts` (the fixed Sauda prompt)
- `temperature: 0.2`, `max_tokens: 400`
- `response_format: {"type":"json_object"}` (retried without it if an older
  server rejects the field)
- `chat_template_kwargs: {"enable_thinking": false}`

The reply is cleaned of code fences, parsed, then **strictly coerced** by
`lib/order.ts`: values outside the fixed vocabulary become `null`, a quantity is
never invented, and `original_message` is always the pasted text.

## Mock mode

`lib/mock.ts` has 4 sample orders (Roman Urdu, 中文, Español, اردو). Mock mode is
on by default so the UI works before the GGUF exists. Toggle it in **Settings**;
the choice and the base URL persist in local `Storage`. Nothing is sent to a
server in mock mode.

## Files

| File | Purpose |
|---|---|
| `App.tsx` | screen, tabs, settings, status line, reply copying |
| `lib/order.ts` | order type, vocabulary, chat template, strict coercion |
| `lib/api.ts` | llama-server client + error messages |
| `lib/mock.ts` | 4 offline samples |
| `lib/replies.ts` | 3 canned reply templates per language |
| `components/OrderCard.tsx` | native order card |
| `components/Varieties.tsx` | static varieties tab |
| `data/varieties.json` | copy of `../data/varieties.json` (bundle-local) |
| `App.test.tsx` | 5 tests: first screen, mock parse, real network stub, error path, varieties |

Changing `../data/varieties.json` requires copying it to `app/data/` (the
bundler only reads files inside the app folder).
