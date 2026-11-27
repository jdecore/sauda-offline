# Sauda Offline — video script (2:00–2:30)

**Format**: screen recording of the phone, vertical 9:16 or 1:1 for LinkedIn.
**Narration**: Spanish. **Subtitles**: English, burned in (CapCut auto-captions,
then correct them). Music: soft, no lyrics, ducked under the voice.

**Rule**: every number spoken or shown is read from the screen after a real run.
If a metric is missing, say "pendiente" / "pending" — do not fill it in. Record
the **airplane-mode icon** at the start and do not cut it.

---

## 0:00–0:12 · Hook (Ibagué rice science)

**Visual**: quick cut of an Ibagué / Tolima rice-field photo or a news headline
(licensed or your own), then the Sauda logo.

**Spanish VO**:
> En Ibagué, Colombia, investigadores de Fedearroz, la Universidad del Tolima y una
> universidad agrícola china trabajan juntos en ciencia del arroz. Pero el comercio
> de arroz sigue viviendo en WhatsApp… y en el campo no siempre hay señal.

**English subtitle**:
> In Ibagué, Colombia, Fedearroz, Universidad del Tolima and a Chinese agricultural
> university share rice science. But rice trade still lives on WhatsApp — and the
> field does not always have signal.

## 0:12–0:28 · The problem, in one message

**Visual**: a messy WhatsApp-style message on screen, highlighted words:
`500 bori`, `1121 steam`, `CIF karachi`, `15 december`, `LC`.

**Spanish VO**:
> Un exportador recibe esto. Variedad, cantidad, puerto, plazo y pago, todo
> mezclado. Un modelo pequeño que improvisa no sirve para un pedido.

**English**:
> An exporter receives this. Variety, quantity, port, deadline and payment, all
> mixed together. A small model that improvises is useless for an order.

## 0:28–0:42 · Airplane mode ON

**Visual**: pull down the notification shade, tap airplane mode. Show Wi-Fi and
data off. Do not cut. Open the Sauda app from the home screen.

**Spanish VO**:
> Sauda corre en el teléfono. Modo avión activado. Sin cuenta, sin nube, sin API.

**English**:
> Sauda runs on the phone. Airplane mode on. No account, no cloud, no API.

## 0:42–1:20 · Three orders, three languages

**Visual**: paste each order, tap **Parse**, let the card appear. Steady, readable.

1. **Roman Urdu**
   `salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC`
   → variety 1121 steam, 500 bori, Karachi, CIF, 2026-12-15, LC.
2. **中文**
   `老板你好，需要IRRI-6，2个集装箱，25%碎米，CIF上海，1月10号前，信用证`
   → IRRI-6, 2 container, 25% broken, Shanghai, CIF, LC.
3. **Español**
   `Hola, necesito 25 toneladas de Super Basmati, FOB Valencia, para el 15 de diciembre, pago LC`
   → Super Basmati, 25 MT, Valencia, FOB, LC.

**Spanish VO**:
> Tres idiomas, el mismo contrato de once campos. Si el mensaje no dice el dato,
> el campo queda nulo. El modelo no inventa cantidades.

**English**:
> Three languages, the same eleven-field contract. If the message does not say it,
> the field stays null. The model does not invent quantities.

## 1:20–1:38 · One-tap reply

**Visual**: tap **Confirm order**; the reply appears in Roman Urdu. Then switch to
the Spanish order and tap **Proponer fecha**; the Spanish reply appears. Show the
copy confirmation.

**Spanish VO**:
> Y la respuesta sale en el idioma del cliente, desde plantillas, no inventada.

**English**:
> And the reply comes back in the customer's language, from templates — not generated.

## 1:38–1:52 · Varieties tab (optional, 8 s)

**Visual**: scroll the **Varieties** tab: Super Basmati, 1121, KSK-133, IRRI-6,
then japonica vs indica.

**Spanish VO**:
> Una pestaña explica las variedades pakistaníes y las compara con el arroz chino.

**English**:
> A tab explains Pakistani varieties and compares them with Chinese rice.

## 1:52–2:12 · Numbers and size

**Visual**: cut to the exact lines in `results/metrics.md` and `run.json`:
JSON valid %, all-fields exact %, field micro-F1, tok/s, RAM, and the GGUF file
size (~0.58 GB). Read only what is on screen. If a row is blank, show it blank and
say "pendiente".

**Spanish VO**:
> Estos son los números reales de la evaluación, en el mismo conjunto de sesenta
> pedidos. El modelo cuantizado pesa unos cero coma cinco ocho gigabytes y corre
> en un portátil y en un Android de gama media.

**English**:
> These are the real evaluation numbers on the same sixty held-out orders. The
> quantized model is about 0.58 GB and runs on a laptop and a mid-range Android.

## 2:12–2:25 · Links and close

**Visual**: repo URL, Hugging Face URL, QR code if possible. End on the logo and
the tagline.

**Spanish VO**:
> Código, modelo y datos están abiertos. Sauda significa "el trato" en el bazaar y
> "la pasión" en la poesía urdu.

**English**:
> Code, model and data are open. Sauda means "the deal" in the bazaar and
> "passion" in Urdu poetry.

**End card**: `github.com/jdecore/sauda-offline` · `#QwenLocalHackathon`

---

## Recording checklist

- [ ] Phone charged, notifications silenced, screen recorder at 1080p/30.
- [ ] `llama-server` and the web app already warm (first token is slow).
- [ ] Airplane mode **on** before recording; show it once, clearly.
- [ ] Font size readable; dark UI; no debug overlay.
- [ ] Record the three orders in one take if possible; cut only between scenes.
- [ ] Metrics screen is the real `metrics.md` from Runbook H — no mock numbers.
- [ ] Spanish captions reviewed; English subtitles burned in.
- [ ] No claim that Colombia imports Pakistani rice; no contaminated-rice rumor.
- [ ] Export 1080×1920, under 200 MB, audio normalised to about −14 LUFS.
