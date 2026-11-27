#!/usr/bin/env python3
"""Generate the synthetic Sauda dataset (train / valid / eval).

Every row is a chat conversation:
  system -> fixed Sauda instruction
  user   -> messy WhatsApp rice-trade order
  assistant -> strict JSON matching schema/order.schema.json

The data is fully synthetic and written by this script. Seeded, reproducible,
and the eval split never shares a prompt with train or valid.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

SYSTEM = (
    "You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. "
    "null for missing fields. Never invent values."
)

LANGS = ["roman-urdu", "urdu", "zh", "es"]
WEIGHTS = {"roman-urdu": 0.40, "urdu": 0.20, "zh": 0.20, "es": 0.20}

VARIETIES = ["1121 steam", "Super Basmati", "KSK-133", "IRRI-6", "parboiled"]
GRADES = ["25% broken", "moisture <=14%", "aged 1-2y"]
UNITS = ["bori", "maund", "kg", "MT", "container"]
PAYMENTS = ["LC", "TT", "Easypaisa", "JazzCash"]

QUANTITIES = [1, 2, 3, 5, 8, 10, 12, 18, 20, 25, 40, 50, 75, 100, 120, 150, 200, 250,
              300, 400, 500, 600, 750, 1000, 1200, 1500, 2000, 2500, 5000, 10000, 25000]

# Explicit deadlines only; the assistant normalizes them to ISO.
DEADLINES = [
    ("2026-12-05", {"roman-urdu": "5 december tak", "urdu": "5 دسمبر تک", "zh": "12月5号之前", "es": "antes del 5 de diciembre"}),
    ("2026-12-10", {"roman-urdu": "10 dec se pehle", "urdu": "10 دسمبر سے پہلے", "zh": "12月10日前", "es": "para el 10 de diciembre"}),
    ("2026-12-15", {"roman-urdu": "15 december deadline", "urdu": "15 دسمبر کی ڈیڈ لائن", "zh": "12月15号交货", "es": "entrega el 15 de diciembre"}),
    ("2026-12-20", {"roman-urdu": "20 dec tak bhejna hai", "urdu": "20 دسمبر تک بھیجنا ہے", "zh": "12月20号前发货", "es": "envío antes del 20 de diciembre"}),
    ("2026-12-31", {"roman-urdu": "31 december tak", "urdu": "31 دسمبر تک", "zh": "12月底之前", "es": "antes de fin de año"}),
    ("2027-01-10", {"roman-urdu": "10 january tak chahiye", "urdu": "10 جنوری تک چاہیے", "zh": "1月10号前", "es": "para el 10 de enero"}),
    ("2027-01-15", {"roman-urdu": "mid january", "urdu": "جنوری کے وسط تک", "zh": "1月中旬", "es": "a mediados de enero"}),
    ("2027-01-31", {"roman-urdu": "january end tak", "urdu": "جنوری کے آخر تک", "zh": "1月底前", "es": "antes de finales de enero"}),
    ("2027-02-10", {"roman-urdu": "10 feb tak", "urdu": "10 فروری تک", "zh": "2月10号之前", "es": "antes del 10 de febrero"}),
    ("2027-02-20", {"roman-urdu": "20 february se pehle", "urdu": "20 فروری سے پہلے", "zh": "2月20日前", "es": "para el 20 de febrero"}),
    ("2027-03-01", {"roman-urdu": "1 march tak", "urdu": "1 مارچ تک", "zh": "3月1号前", "es": "antes del 1 de marzo"}),
    ("2027-03-15", {"roman-urdu": "15 march deadline", "urdu": "15 مارچ کی ڈیڈ لائن", "zh": "3月15号", "es": "el 15 de marzo"}),
]

PORTS = {
    "PK": ["Karachi", "Port Qasim"],
    "CN": ["Shanghai"],
    "ES": ["Valencia"],
    "MX": [],  # no allowed Mexican port in the fixed vocabulary -> null
}

VARIETY_BY_LANG = {
    "roman-urdu": ["1121 steam", "Super Basmati", "KSK-133", "IRRI-6", "parboiled"],
    "urdu": ["1121 steam", "Super Basmati", "KSK-133", "IRRI-6", "parboiled"],
    "zh": ["IRRI-6", "parboiled", "IRRI-6"],
    "es": ["Super Basmati", "1121 steam", "parboiled"],
}

VARIETY_TEXT = {
    "1121 steam": {
        "roman-urdu": ["1121 steam", "1121 steam wala", "1121 steam chawal"],
        "urdu": ["1121 اسٹیم", "1121 اسٹیم والا"],
        "zh": ["1121 steam", "1121蒸谷米"],
        "es": ["1121 steam", "basmati 1121 steam"],
    },
    "Super Basmati": {
        "roman-urdu": ["super basmati", "super basmati chawal"],
        "urdu": ["سپر باسمتی", "سپر باسمتی چاول"],
        "zh": ["Super Basmati", "超级巴斯马蒂"],
        "es": ["super basmati", "basmati súper"],
    },
    "KSK-133": {
        "roman-urdu": ["KSK-133", "KSK 133"],
        "urdu": ["KSK-133", "کے ایس کے 133"],
        "zh": ["KSK-133"],
        "es": ["KSK-133"],
    },
    "IRRI-6": {
        "roman-urdu": ["IRRI-6", "irri 6", "IRRI6"],
        "urdu": ["IRRI-6", "ارئی 6"],
        "zh": ["IRRI-6", "IRRI6", "六号长粒"],
        "es": ["IRRI-6", "irri 6"],
    },
    "parboiled": {
        "roman-urdu": ["parboiled", "parboil"],
        "urdu": ["پاربوائلڈ", "پاربوائل"],
        "zh": ["parboiled", "蒸谷米"],
        "es": ["parboiled", "parbolizado"],
    },
}

GRADE_TEXT = {
    "25% broken": {
        "roman-urdu": ["25% broken", "25 percent broken", "25% broken chalega"],
        "urdu": ["25% ٹوٹا", "25 فیصد ٹوٹا"],
        "zh": ["25%碎米", "碎米率25%"],
        "es": ["25% partido", "25% de grano partido"],
    },
    "moisture <=14%": {
        "roman-urdu": ["moisture 14% se neeche", "moisture max 14%", "14% moisture"],
        "urdu": ["نمی 14 فیصد سے کم", "moisture 14% maximum"],
        "zh": ["水分14%以下", "水分不超过14%"],
        "es": ["humedad máxima 14%", "humedad por debajo del 14%"],
    },
    "aged 1-2y": {
        "roman-urdu": ["aged 1-2 years", "1 se 2 saal purana", "purana chawal 1-2y"],
        "urdu": ["1 سے 2 سال پرانا", "ایک دو سال پرانا چاول"],
        "zh": ["陈米1到2年", "存放1-2年"],
        "es": ["añejado 1-2 años", "de 1 a 2 años"],
    },
}

UNIT_TEXT = {
    "bori": {"roman-urdu": ["bori", "boree", "boriyan"], "urdu": ["بوری", "بوریاں"], "zh": ["袋"], "es": ["sacos"]},
    "maund": {"roman-urdu": ["maund", "mann"], "urdu": ["من"], "zh": ["maund"], "es": ["maund"]},
    "kg": {"roman-urdu": ["kg", "kilo"], "urdu": ["کلو", "کلوگرام"], "zh": ["公斤"], "es": ["kilos", "kg"]},
    "MT": {"roman-urdu": ["MT", "ton", "metric ton"], "urdu": ["میٹرک ٹن", "ٹن"], "zh": ["吨"], "es": ["toneladas", "TM"]},
    "container": {"roman-urdu": ["container", "containers"], "urdu": ["کنٹینر"], "zh": ["集装箱", "柜"], "es": ["contenedor", "contenedores"]},
}

PAYMENT_TEXT = {
    "LC": {"roman-urdu": ["LC", "letter of credit"], "urdu": ["ایل سی", "لیٹر آف کریڈٹ"], "zh": ["信用证"], "es": ["carta de crédito", "LC"]},
    "TT": {"roman-urdu": ["TT", "bank transfer"], "urdu": ["ٹی ٹی", "بینک ٹرانسفر"], "zh": ["电汇", "TT"], "es": ["transferencia bancaria", "TT"]},
    "Easypaisa": {"roman-urdu": ["Easypaisa", "easy paisa"], "urdu": ["ایزی پیسہ"], "zh": ["Easypaisa"], "es": ["Easypaisa"]},
    "JazzCash": {"roman-urdu": ["JazzCash", "jazz cash"], "urdu": ["جاز کیش"], "zh": ["JazzCash"], "es": ["JazzCash"]},
}

COUNTRIES_BY_LANG = {"roman-urdu": ["PK"], "urdu": ["PK"], "zh": ["CN"], "es": ["ES", "ES", "ES", "MX"]}

GREETINGS = {
    "roman-urdu": ["salam bhai", "assalam o alaikum", "aoa bhai", "salam", "bhai salam", "hi bhai"],
    "urdu": ["السلام علیکم", "سلام بھائی", "اسلام علیکم", "صبح بخیر"],
    "zh": ["你好", "您好", "早上好", "老板你好"],
    "es": ["buenas", "hola", "buenos días", "buenas tardes"],
}

FILLERS = {
    "roman-urdu": [
        "yaar suno", "ek baat hai", "jaldi batana", "rate kya hai", "bhej dena", "confirm karo",
        "whatsapp pe reply karna", "voice note sun liya?", "samajh gaye?", "theek hai", "plz jaldi",
        "market tight hai", "quality achi honi chahiye", "sample bhej dena", "payment ready hai",
    ],
    "urdu": [
        "جلدی بتائیں", "ریٹ کیا ہے", "بھیج دیں", "کنفرم کریں", "واٹس ایپ پر جواب دیں",
        "سیمپل بھیج دیں", "مارکیٹ ٹائٹ ہے", "کوالٹی اچھی ہونی چاہیے", "پیمنٹ تیار ہے",
    ],
    "zh": [
        "尽快回复", "价格多少", "先发样品", "质量要好", "市场很紧", "确认一下", "收到请回复", "谢谢",
        "这批比较急", "老客户了",
    ],
    "es": [
        "dime algo", "¿precio?", "mándame muestra", "la calidad tiene que ser buena",
        "el mercado está tenso", "confirmo hoy", "urgente", "gracias", "ya te paso la orden",
        "somos clientes de siempre",
    ],
}

TYPOS = {
    "roman-urdu": [("chahiye", "chahye"), ("bhej", "bheej"), ("quantity", "qty"), ("please", "plz"),
                    ("confirm", "confrm"), ("delivery", "delivry"), ("tomorrow", "tomorow")],
    "es": [("necesito", "nesesito"), ("cantidad", "cantida"), ("toneladas", "tonelada"),
           ("contendores", "contenedores"), ("urgente", "urjente"), ("calidad", "calida")],
    "zh": [],
    "urdu": [],
}

QTY_WORDS = {
    "roman-urdu": {1: "ek", 2: "do", 3: "teen", 5: "paanch", 10: "das", 20: "bees", 25: "pachees",
                    50: "pachas", 100: "sau", 200: "do sau", 500: "paanch sau", 1000: "hazar"},
    "urdu": {1: "ایک", 2: "دو", 3: "تین", 5: "پانچ", 10: "دس", 20: "بیس", 25: "پچیس",
             50: "پچاس", 100: "سو", 200: "دو سو", 500: "پانچ سو", 1000: "ہزار"},
    "zh": {1: "一", 2: "两", 3: "三", 5: "五", 10: "十", 20: "二十", 25: "二十五",
           50: "五十", 100: "一百", 200: "两百", 500: "五百", 1000: "一千"},
    "es": {1: "una", 2: "dos", 3: "tres", 5: "cinco", 10: "diez", 20: "veinte", 25: "veinticinco",
           50: "cincuenta", 100: "cien", 200: "doscientas", 500: "quinientas", 1000: "mil"},
}

PORT_TEXT = {
    "Karachi": {"roman-urdu": ["Karachi", "karachi port"], "urdu": ["کراچی", "کراچی پورٹ"], "zh": ["Karachi"], "es": ["Karachi"]},
    "Port Qasim": {"roman-urdu": ["Port Qasim", "qasim port"], "urdu": ["پورٹ قاسم", "قاسم پورٹ"], "zh": ["Port Qasim"], "es": ["Port Qasim"]},
    "Valencia": {"roman-urdu": ["Valencia", "valencia port"], "urdu": ["ویلنسیا"], "zh": ["瓦伦西亚"], "es": ["Valencia", "puerto de Valencia"]},
    "Shanghai": {"roman-urdu": ["Shanghai"], "urdu": ["شنگھائی"], "zh": ["上海", "上海港"], "es": ["Shanghái"]},
    "Buenaventura": {"roman-urdu": ["Buenaventura"], "urdu": ["بیناویں تورا"], "zh": ["布埃纳文图拉"], "es": ["Buenaventura"]},
}


def allocate(total: int, weights: dict[str, float]) -> dict[str, int]:
    counts = {k: int(total * w) for k, w in weights.items()}
    remainder = total - sum(counts.values())
    order = sorted(weights, key=lambda k: -(total * weights[k] - counts[k]))
    for i in range(remainder):
        counts[order[i % len(order)]] += 1
    return counts


def maybe(rng: random.Random, p: float, value):
    return value if rng.random() < p else None


def pick_deadline(rng: random.Random, lang: str):
    iso, texts = rng.choice(DEADLINES)
    return iso, texts[lang]


def build_record(rng: random.Random, lang: str) -> dict:
    country = rng.choice(COUNTRIES_BY_LANG[lang])

    variety = rng.choice(VARIETY_BY_LANG[lang]) if rng.random() < 0.9 else None
    grade = rng.choice(GRADES) if rng.random() < 0.5 else None
    quantity = rng.choice(QUANTITIES) if rng.random() < 0.9 else None
    units = ["bori", "maund", "kg", "MT", "container"] if lang in ("roman-urdu", "urdu") else ["MT", "kg", "container"]
    unit = rng.choice(units) if quantity is not None else None
    # "container" only makes sense with small counts.
    if unit == "container":
        quantity = rng.choice([1, 2, 3, 5])
    elif unit == "MT" and quantity is not None:
        quantity = rng.choice([20, 25, 50, 100, 200, 500, 1000, 5000, 25000])
    elif unit == "kg" and quantity is not None:
        quantity = rng.choice([5000, 10000, 25000, 50000])
    elif unit in ("bori", "maund") and quantity is not None:
        quantity = rng.choice([100, 200, 500, 1000, 2000, 5000])

    port = rng.choice(PORTS[country]) if (PORTS[country] and rng.random() < 0.75) else None
    incoterm = rng.choice(["FOB", "CIF", "EXW"]) if rng.random() < 0.6 else None
    if incoterm == "EXW":
        port = None  # EXW has no destination port by definition
    deadline_iso, deadline_text = pick_deadline(rng, lang) if rng.random() < 0.6 else (None, None)
    payment = rng.choice(["LC", "TT"]) if lang in ("zh", "es") else rng.choice(PAYMENTS)
    payment = payment if rng.random() < 0.65 else None

    fields = {
        "lang": lang,
        "buyer_country": country,
        "variety": variety,
        "grade": grade,
        "quantity": quantity,
        "unit": unit,
        "destination_port": port,
        "incoterm": incoterm,
        "deadline": deadline_iso,
        "payment": payment,
    }
    # deadline_text is phrasing-only: it must never reach the JSON row.
    message = compose(rng, lang, {**fields, "deadline_text": deadline_text})
    fields["original_message"] = message
    return fields


def qty_phrase(rng: random.Random, lang: str, qty: int, unit: str) -> str:
    unit_word = rng.choice(UNIT_TEXT[unit][lang])
    use_words = qty in QTY_WORDS[lang] and rng.random() < 0.25
    number = QTY_WORDS[lang][qty] if use_words else str(qty)
    if lang == "zh":
        return f"{number}{unit_word}"
    if lang == "es":
        if unit == "MT":
            return f"{number} toneladas"
        return f"{number} {unit_word}"
    if lang == "urdu":
        return f"{number} {unit_word}"
    return f"{number} {unit_word}"


def compose(rng: random.Random, lang: str, f: dict) -> str:
    parts: list[str] = []

    if rng.random() < 0.7:
        parts.append(rng.choice(GREETINGS[lang]))

    core: list[str] = []
    if f["variety"]:
        core.append(rng.choice(VARIETY_TEXT[f["variety"]][lang]))
    if f["quantity"] is not None and f["unit"]:
        core.append(qty_phrase(rng, lang, f["quantity"], f["unit"]))
    elif f["quantity"] is not None:
        core.append(str(f["quantity"]))
    if f["grade"]:
        core.append(rng.choice(GRADE_TEXT[f["grade"]][lang]))
    if f["incoterm"]:
        core.append(f["incoterm"])
    if f["destination_port"]:
        core.append(rng.choice(PORT_TEXT[f["destination_port"]][lang]))
    if f["deadline"]:
        core.append(f["deadline_text"])
    if f["payment"]:
        core.append(rng.choice(PAYMENT_TEXT[f["payment"]][lang]))

    if not core:
        # At least something order-like even when every field is null.
        core.append({"roman-urdu": "ek rice order hai, details baad mein",
                     "urdu": "چاول کا آرڈر ہے، تفصیل بعد میں",
                     "zh": "有个大米订单，细节稍后发",
                     "es": "tengo un pedido de arroz, detalles luego"}[lang])

    joiner = {"roman-urdu": " ", "urdu": " ", "zh": "，", "es": " "}[lang]
    body = joiner.join(core)

    lead = {
        "roman-urdu": ["mujhe chahiye", "need hai", "order hai", "chahiye mujhe", "requirement hai"],
        "urdu": ["مجھے چاہیے", "ضرورت ہے", "آرڈر ہے", "درکار ہے"],
        "zh": ["我要", "需要", "采购", "订购"],
        "es": ["necesito", "quiero", "me hace falta", "necesitamos"],
    }[lang]
    lead = rng.choice(lead)

    if lang == "zh":
        sentence = f"{lead}{body}"
    elif lang == "es":
        sentence = f"{lead} {body}"
    elif lang == "urdu":
        sentence = f"{lead} {body}"
    else:
        sentence = f"{lead} {body}"

    parts.append(sentence)

    if rng.random() < 0.75:
        parts.append(rng.choice(FILLERS[lang]))
    if rng.random() < 0.35:
        parts.append(rng.choice(FILLERS[lang]))

    text = {"roman-urdu": " ", "urdu": " ", "zh": "，", "es": " "}[lang].join(parts)
    if lang == "zh":
        text = text.replace("，，", "，") + rng.choice(["", "。", "！"])
    if lang == "es":
        text += rng.choice(["", ".", "!!", " 🙏"])
    if lang == "roman-urdu":
        text += rng.choice(["", ".", "..", " 🙏", " bhai"])

    for src, dst in TYPOS[lang]:
        if rng.random() < 0.4 and src in text:
            text = text.replace(src, dst, 1)

    if lang == "roman-urdu":
        text = text.replace("quantity", "qty") if rng.random() < 0.3 else text
        if rng.random() < 0.3:
            text = text.lower()

    return text.strip()


def write_split(path: Path, rows: list[dict]) -> None:
    with path.open("w", encoding="utf-8", newline="\n") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False) + "\n")


def make_rows(seed: int, total: int, blocked: set[str]) -> list[dict]:
    rng = random.Random(seed)
    per_lang = allocate(total, WEIGHTS)
    rows: list[dict] = []
    for lang, count in per_lang.items():
        seen = 0
        attempts = 0
        while seen < count:
            attempts += 1
            if attempts > count * 60:
                raise RuntimeError(f"could not make {count} unique {lang} prompts")
            fields = build_record(rng, lang)
            msg = fields["original_message"]
            if msg in blocked or len(msg) < 8:
                continue
            blocked.add(msg)
            rows.append({
                "messages": [
                    {"role": "system", "content": SYSTEM},
                    {"role": "user", "content": msg},
                    {"role": "assistant", "content": json.dumps(fields, ensure_ascii=False)},
                ]
            })
            seen += 1
    rng.shuffle(rows)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--train", type=int, default=900)
    parser.add_argument("--valid", type=int, default=40)
    parser.add_argument("--eval", type=int, default=60)
    parser.add_argument("--seed", type=int, default=3407)
    args = parser.parse_args()

    DATA.mkdir(parents=True, exist_ok=True)
    blocked: set[str] = set()
    train = make_rows(args.seed, args.train, blocked)
    valid = make_rows(args.seed + 1, args.valid, blocked)
    evals = make_rows(args.seed + 2, args.eval, blocked)

    write_split(DATA / "train.jsonl", train)
    write_split(DATA / "valid.jsonl", valid)
    write_split(DATA / "eval.jsonl", evals)

    manifest = {
        "generator": "scripts/gen_dataset.py",
        "seed": args.seed,
        "system_prompt": SYSTEM,
        "splits": {"train": len(train), "valid": len(valid), "eval": len(evals)},
        "language_mix": {lang: allocate(len(train), WEIGHTS)[lang] for lang in LANGS},
        "sha256": {
            name: hashlib.sha256((DATA / f"{name}.jsonl").read_bytes()).hexdigest()
            for name in ("train", "valid", "eval")
        },
        "license": "MIT (synthetic, generated by this repository; no scraped customer records)",
    }
    (DATA / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest["splits"]), "->", DATA)


if __name__ == "__main__":
    main()
