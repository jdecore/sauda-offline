import { Text, View } from "nsh";
import { COUNTRY_LABEL, LANG_LABEL, Order } from "../lib/order";

function Field(props: { label: string; value: string; wide?: boolean }) {
  return (
    <View class={`rounded-xl border border-[#26362E] bg-[#0C1511] px-3 py-2 ${props.wide ? "w-full" : "flex-1 min-w-[132px]"}`}>
      <Text class="text-[10px] font-semibold tracking-[0.12em] text-[#7E8F86]">{props.label}</Text>
      <Text class={`mt-1 text-[15px] ${props.value === "—" ? "text-[#5C6B63]" : "text-[#F1EFE8]"}`}>{props.value}</Text>
    </View>
  );
}

export function OrderCard(props: { order: Order }) {
  const o = props.order;
  const title = o.variety ?? "Rice order";
  const quantity =
    o.quantity === null ? "—" : `${o.quantity}${o.unit ? ` ${o.unit}` : ""}`;

  return (
    <View class="rounded-2xl border border-[#2E4638] bg-[#111C17] p-4 gap-3">
      <View class="flex-row items-start justify-between gap-3">
        <View class="flex-1 gap-1">
          <Text class="text-[11px] font-semibold tracking-[0.16em] text-[#B08D57]">ORDER CARD</Text>
          <Text class="text-[22px] font-semibold text-[#F7F4EA]">{title}</Text>
          <Text class="text-[12px] text-[#93A199]">
            {COUNTRY_LABEL[o.buyer_country] ?? o.buyer_country}
            {o.grade ? ` · ${o.grade}` : ""}
          </Text>
        </View>
        <View class="rounded-full border border-[#3B5446] bg-[#0B1410] px-3 py-1">
          <Text class="text-[11px] font-medium text-[#D8C9A8]">{LANG_LABEL[o.lang]}</Text>
        </View>
      </View>

      <View class="flex-row flex-wrap gap-2">
        <Field label="QUANTITY" value={quantity} />
        <Field label="INCOTERM" value={o.incoterm ?? "—"} />
        <Field label="PORT" value={o.destination_port ?? "—"} />
        <Field label="PAYMENT" value={o.payment ?? "—"} />
        <Field label="DEADLINE" value={o.deadline ?? "—"} wide />
      </View>

      <View class="rounded-xl border border-[#22312A] bg-[#0B1410] px-3 py-2 gap-1">
        <Text class="text-[10px] font-semibold tracking-[0.12em] text-[#7E8F86]">ORIGINAL</Text>
        <Text class="text-[13px] leading-[20px] text-[#C9D2CC]">{o.original_message}</Text>
      </View>
    </View>
  );
}
