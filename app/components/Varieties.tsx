import { Text, View } from "nsh";
import varieties from "../data/varieties.json";

interface Variety {
  name: string;
  type: string;
  grain: string;
  aroma: string;
  broken_grade: string;
  uses: string;
  why_buyers_ask: string;
}

interface Comparison {
  name: string;
  type: string;
  grain: string;
  aroma: string;
  uses: string;
  contrast: string;
}

function VarietyCard(props: { item: Variety }) {
  const v = props.item;
  return (
    <View class="rounded-2xl border border-[#26362E] bg-[#101A15] p-4 gap-2">
      <Text class="text-[17px] font-semibold text-[#F5F1E6]">{v.name}</Text>
      <Text class="text-[12px] text-[#B08D57]">{v.type}</Text>
      <Text class="text-[13px] leading-[20px] text-[#AEBAB3]">{v.uses}</Text>
      <View class="flex-row flex-wrap gap-2 pt-1">
        <View class="rounded-lg bg-[#0B1410] px-2 py-1">
          <Text class="text-[11px] text-[#93A199]">Grain: {v.grain}</Text>
        </View>
        <View class="rounded-lg bg-[#0B1410] px-2 py-1">
          <Text class="text-[11px] text-[#93A199]">Aroma: {v.aroma}</Text>
        </View>
      </View>
      <Text class="text-[12px] leading-[18px] text-[#8E9C94]">{v.broken_grade}</Text>
      <Text class="text-[12px] leading-[18px] text-[#7F9187]">{v.why_buyers_ask}</Text>
    </View>
  );
}

export function Varieties() {
  return (
    <View class="gap-3">
      <Text class="text-[11px] font-semibold tracking-[0.16em] text-[#B08D57]">PAKISTANI RICE</Text>
      {varieties.pakistani.map((item) => (
        <VarietyCard item={item} />
      ))}

      <Text class="mt-3 text-[11px] font-semibold tracking-[0.16em] text-[#B08D57]">CHINESE COMPARISON</Text>
      <Text class="text-[12px] leading-[18px] text-[#8E9C94]">
        Reference only. No market statistics; these are general grain and use descriptions.
      </Text>
      {varieties.chinese_comparison.map((item) => (
        <View class="rounded-2xl border border-[#26362E] bg-[#101A15] p-4 gap-2">
          <Text class="text-[16px] font-semibold text-[#F5F1E6]">{item.name}</Text>
          <Text class="text-[12px] text-[#B08D57]">{item.type}</Text>
          <Text class="text-[13px] leading-[20px] text-[#AEBAB3]">Uses: {item.uses}</Text>
          <Text class="text-[12px] leading-[18px] text-[#8E9C94]">{item.contrast}</Text>
        </View>
      ))}
    </View>
  );
}
