/**
 * The order contract shared by the parser, the card and the reply templates.
 * Mirrors schema/order.schema.json exactly (English keys, nulls for missing).
 */

export type Lang = "roman-urdu" | "urdu" | "zh" | "es";

export interface Order {
  lang: Lang;
  buyer_country: string;
  variety: string | null;
  grade: string | null;
  quantity: number | null;
  unit: string | null;
  destination_port: string | null;
  incoterm: string | null;
  deadline: string | null;
  payment: string | null;
  original_message: string;
}

export const SYSTEM_PROMPT =
  "You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. " +
  "null for missing fields. Never invent values.";

export const VARIETIES = ["1121 steam", "Super Basmati", "KSK-133", "IRRI-6", "parboiled"];
export const GRADES = ["25% broken", "moisture <=14%", "aged 1-2y"];
export const UNITS = ["bori", "maund", "kg", "MT", "container"];
export const PORTS = ["Karachi", "Port Qasim", "Valencia", "Shanghai", "Buenaventura"];
export const INCOTERMS = ["FOB", "CIF", "EXW"];
export const PAYMENTS = ["LC", "TT", "Easypaisa", "JazzCash"];

export const LANG_LABEL: Record<Lang, string> = {
  "roman-urdu": "Roman Urdu",
  urdu: "اردو",
  zh: "中文",
  es: "Español",
};

export const COUNTRY_LABEL: Record<string, string> = {
  PK: "Pakistan",
  CN: "China",
  ES: "Spain",
  MX: "Mexico",
};

const COUNTRY_FOR_LANG: Record<Lang, string> = {
  "roman-urdu": "PK",
  urdu: "PK",
  zh: "CN",
  es: "ES",
};

export function detectLang(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return "urdu";
  if (/[\u4e00-\u9fff]/.test(text)) return "zh";
  if (/[ñáéíóú¿¡]|\b(necesito|quiero|toneladas|precio|gracias|hola|entrega|pago|calidad)\b/i.test(text)) {
    return "es";
  }
  return "roman-urdu";
}

function pickEnum(value: unknown, allowed: string[], matcher: (v: string) => string | null): string | null {
  if (typeof value !== "string") return null;
  const direct = allowed.find((a) => a.toLowerCase() === value.trim().toLowerCase());
  if (direct) return direct;
  const mapped = matcher(value.trim().toLowerCase());
  if (!mapped) return null;
  return allowed.find((a) => a.toLowerCase() === mapped.toLowerCase()) ?? null;
}

function mapVariety(v: string): string | null {
  if (v.includes("1121")) return "1121 steam";
  if (v.includes("super") || (v.includes("basmati") && !v.includes("1121"))) return "Super Basmati";
  if (v.includes("ksk")) return "KSK-133";
  if (v.includes("irri")) return "IRRI-6";
  if (v.includes("parboil") || v.includes("parboliz") || v.includes("蒸谷")) return "parboiled";
  return null;
}

function mapGrade(v: string): string | null {
  if (v.includes("25") || v.includes("brown") || v.includes("碎")) return "25% broken";
  if (v.includes("moist") || v.includes("humedad") || v.includes("نمی") || v.includes("水分")) return "moisture <=14%";
  if (v.includes("aged") || v.includes("añej") || v.includes("purana") || v.includes("陈")) return "aged 1-2y";
  return null;
}

function mapUnit(v: string): string | null {
  if (v.includes("container") || v.includes("contenedor") || v.includes("柜") || v.includes("集装箱")) return "container";
  if (v.includes("maund") || v.includes("mann") || v.includes("من")) return "maund";
  if (v.includes("bori") || v.includes("bag") || v.includes("saco") || v.includes("袋") || v.includes("بوری")) return "bori";
  if (v.includes("kg") || v.includes("kilo") || v.includes("公斤") || v.includes("کلو")) return "kg";
  if (v.includes("mt") || v.includes("ton") || v.includes("tm") || v.includes("吨") || v.includes("ٹن")) return "MT";
  return null;
}

function mapPort(v: string): string | null {
  if (v.includes("qasim") || v.includes("قاسم")) return "Port Qasim";
  if (v.includes("karachi") || v.includes("کراچی")) return "Karachi";
  if (v.includes("valencia") || v.includes("ویلنسیا") || v.includes("瓦伦西亚")) return "Valencia";
  if (v.includes("shanghai") || v.includes("上海") || v.includes("شنگھائی")) return "Shanghai";
  if (v.includes("buenaventura") || v.includes("بیناویں")) return "Buenaventura";
  return null;
}

function mapPayment(v: string): string | null {
  if (v.includes("easypaisa") || v.includes("easy paisa") || v.includes("ایزی")) return "Easypaisa";
  if (v.includes("jazzcash") || v.includes("jazz cash") || v.includes("جاز")) return "JazzCash";
  if (v.includes("lc") || v.includes("letter of credit") || v.includes("کریدٹ") || v.includes("信用证")) return "LC";
  if (v.includes("tt") || v.includes("transfer") || v.includes("电汇") || v.includes("ٹی ٹی")) return "TT";
  return null;
}

/** Strict, defensive coercion: unknown or malformed values become null. Never guesses a number. */
export function coerceOrder(raw: unknown, original: string): Order {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const lang =
    typeof o.lang === "string" && ["roman-urdu", "urdu", "zh", "es"].includes(o.lang)
      ? (o.lang as Lang)
      : detectLang(original);

  let quantity: number | null = null;
  if (typeof o.quantity === "number" && Number.isFinite(o.quantity) && o.quantity > 0) {
    quantity = o.quantity;
  } else if (typeof o.quantity === "string") {
    const n = Number(o.quantity.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(n) && n > 0) quantity = n;
  }

  let unit = pickEnum(o.unit, UNITS, mapUnit);
  if (quantity === null) unit = null;

  const buyer_country =
    typeof o.buyer_country === "string" && /^[A-Za-z]{2}$/.test(o.buyer_country.trim())
      ? o.buyer_country.trim().toUpperCase()
      : COUNTRY_FOR_LANG[lang];

  return {
    lang,
    buyer_country,
    variety: pickEnum(o.variety, VARIETIES, mapVariety),
    grade: pickEnum(o.grade, GRADES, mapGrade),
    quantity,
    unit,
    destination_port: pickEnum(o.destination_port, PORTS, mapPort),
    incoterm: pickEnum(o.incoterm, INCOTERMS, (v) => v.toUpperCase()),
    deadline: typeof o.deadline === "string" && o.deadline.trim() ? o.deadline.trim() : null,
    payment: pickEnum(o.payment, PAYMENTS, mapPayment),
    original_message: original,
  };
}

export function parseOrderText(text: string, original: string): Order {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  let raw: unknown;
  try {
    raw = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("The model did not return JSON.");
    raw = JSON.parse(cleaned.slice(start, end + 1));
  }
  return coerceOrder(raw, original);
}

export function emptyOrder(original: string): Order {
  return coerceOrder({}, original);
}
