/** Four offline samples so the UI works before the model exists. Toggle in Settings. */

import { Order, coerceOrder } from "./order";

export interface MockSample {
  id: string;
  label: string;
  text: string;
  order: Order;
}

const raw = (
  lang: string,
  country: string,
  variety: string | null,
  grade: string | null,
  quantity: number | null,
  unit: string | null,
  port: string | null,
  incoterm: string | null,
  deadline: string | null,
  payment: string | null,
) => ({
  lang,
  buyer_country: country,
  variety,
  grade,
  quantity,
  unit,
  destination_port: port,
  incoterm,
  deadline,
  payment,
});

const SAMPLES: Omit<MockSample, "order">[] = [
  {
    id: "ru",
    label: "Roman Urdu",
    text: "salam bhai 500 bori 1121 steam chahiye CIF karachi, 15 december tak, LC. jaldi confirm karo",
  },
  {
    id: "zh",
    label: "中文",
    text: "老板你好，需要IRRI-6，2个集装箱，25%碎米，CIF上海，1月10号前，信用证，谢谢",
  },
  {
    id: "es",
    label: "Español",
    text: "Hola, necesito 25 toneladas de Super Basmati, 25% partido, FOB Valencia, para el 15 de diciembre, pago LC",
  },
  {
    id: "ur",
    label: "اردو",
    text: "اسلام علیکم، مجھے 1000 بوری KSK-133 چاہیے، EXW، 20 فروری سے پہلے، جاز کیش",
  },
];

const RAW = [
  raw("roman-urdu", "PK", "1121 steam", null, 500, "bori", "Karachi", "CIF", "2026-12-15", "LC"),
  raw("zh", "CN", "IRRI-6", "25% broken", 2, "container", "Shanghai", "CIF", "2027-01-10", "LC"),
  raw("es", "ES", "Super Basmati", "25% broken", 25, "MT", "Valencia", "FOB", "2026-12-15", "LC"),
  raw("urdu", "PK", "KSK-133", null, 1000, "bori", null, "EXW", "2027-02-20", "JazzCash"),
];

export const MOCK_SAMPLES: MockSample[] = SAMPLES.map((sample, i) => ({
  ...sample,
  order: coerceOrder(RAW[i], sample.text),
}));

export function parseMock(text: string): Order {
  const exact = MOCK_SAMPLES.find((s) => s.text === text);
  if (exact) return exact.order;
  const hit = MOCK_SAMPLES.find((s) => s.id === "ru");
  return coerceOrder(RAW[0], text.trim() || (hit ? hit.text : ""));
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
