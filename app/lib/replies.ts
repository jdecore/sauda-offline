/** Three canned reply templates, in the sender's language. Templates only: no free generation. */

import { Lang, Order } from "./order";

export interface Reply {
  id: "confirm" | "price" | "date";
  label: string;
  text: string;
}

function qty(order: Order): string {
  if (order.quantity === null) return "";
  return order.unit ? `${order.quantity} ${order.unit}` : `${order.quantity}`;
}

function variety(order: Order): string {
  return order.variety ?? "";
}

function extras(order: Order): string {
  return [order.incoterm, order.destination_port].filter(Boolean).join(" ");
}

const LABELS: Record<Lang, { confirm: string; price: string; date: string }> = {
  "roman-urdu": { confirm: "Confirm order", price: "Ask price", date: "Propose date" },
  urdu: { confirm: "آرڈر کنفرم", price: "ریٹ پوچھیں", date: "تاریخ تجویز کریں" },
  zh: { confirm: "确认订单", price: "询问价格", date: "提议日期" },
  es: { confirm: "Confirmar pedido", price: "Pedir precio", date: "Proponer fecha" },
};

function confirmText(order: Order): string {
  const parts = [qty(order), variety(order), order.grade ?? ""].filter(Boolean).join(" ");
  const terms = extras(order);
  const d = order.deadline ?? "";
  const p = order.payment ?? "";
  switch (order.lang) {
    case "urdu":
      return [
        "کنفرم ہو گیا",
        parts ? `: ${parts}` : "",
        terms ? `۔ ${terms}` : "",
        d ? `۔ ڈیلیوری: ${d}` : "",
        p ? `۔ پیمنٹ: ${p}` : "",
        "۔ شکریہ!",
      ].join("");
    case "zh":
      return [
        "确认订单",
        parts ? `：${parts}` : "",
        terms ? `，${terms}` : "",
        d ? `，${d}交货` : "",
        p ? `，付款${p}` : "",
        "。谢谢！",
      ].join("");
    case "es":
      return [
        "Confirmado",
        parts ? `: ${parts}` : "",
        terms ? `, ${terms}` : "",
        d ? `, entrega ${d}` : "",
        p ? `, pago ${p}` : "",
        ". ¡Gracias!",
      ].join("");
    default:
      return [
        "Order confirmed",
        parts ? `: ${parts}` : "",
        terms ? `, ${terms}` : "",
        d ? `, delivery ${d}` : "",
        p ? `, payment ${p}` : "",
        ". Shukriya!",
      ].join("");
  }
}

function priceText(order: Order): string {
  const parts = [qty(order), variety(order)].filter(Boolean).join(" ");
  switch (order.lang) {
    case "urdu":
      return parts
        ? `اس آرڈر کا ریٹ کیا ہے؟ ${parts}۔ بہترین قیمت بتائیں۔`
        : "اس آرڈر کا بہترین ریٹ بتائیں۔";
    case "zh":
      return parts ? `请报一下价格：${parts}。` : "请报一下最好的价格。";
    case "es":
      return parts
        ? `¿Qué precio nos das para ${parts}? Envíanos tu mejor oferta.`
        : "Envíanos tu mejor precio, por favor.";
    default:
      return parts
        ? `Is order ka rate kya hai? ${parts}. Apna best price batao.`
        : "Is order ka best rate batao please.";
  }
}

function dateText(order: Order): string {
  const d = order.deadline;
  switch (order.lang) {
    case "urdu":
      return d ? `ڈیلیوری ${d} تک ممکن ہے۔ کنفرم کریں؟` : "ڈیلیوری کی تاریخ کنفرم کر دیں۔";
    case "zh":
      return d ? `可以在${d}之前交货，请确认。` : "请确认交货日期。";
    case "es":
      return d ? `Podemos entregar antes del ${d}. ¿Lo confirmas?` : "Confírmanos la fecha de entrega, por favor.";
    default:
      return d ? `Delivery ${d} tak possible hai. Confirm karo?` : "Delivery date confirm kar do please.";
  }
}

export function buildReplies(order: Order): Reply[] {
  const l = LABELS[order.lang];
  return [
    { id: "confirm", label: l.confirm, text: confirmText(order) },
    { id: "price", label: l.price, text: priceText(order) },
    { id: "date", label: l.date, text: dateText(order) },
  ];
}
