import { Clipboard, mount, Scroll, signal, Storage, Text, View } from "nsh";
import { Input } from "nsh/base";
import { DEFAULT_BASE_URL, parseWithModel } from "./lib/api";
import { MOCK_SAMPLES, delay, parseMock } from "./lib/mock";
import { Order } from "./lib/order";
import { buildReplies, Reply } from "./lib/replies";
import { OrderCard } from "./components/OrderCard";
import { Varieties } from "./components/Varieties";

type Tab = "parse" | "varieties";
type StatusTone = "idle" | "ok" | "error";

const INK = "#F6F2E7";
const MUTED = "#8C9A92";
const GOLD = "#C39B5F";
const GREEN = "#0E1712";
const CARD = "#111C16";
const BORDER = "#2A3D33";

function TabButton(props: { label: string; active: boolean; onPress: () => void }) {
  return (
    <View
      onPress={props.onPress}
      role="tab"
      accessibilityState={{ selected: props.active }}
      class={`flex-1 items-center justify-center rounded-xl px-3 py-2 ${
        props.active ? "bg-[#1E3227] border border-[#3E5A49]" : "border border-transparent"
      }`}
    >
      <Text class={`text-[13px] font-semibold ${props.active ? "text-[#F3EBD8]" : "text-[#8C9A92]"}`}>
        {props.label}
      </Text>
    </View>
  );
}

function ActionButton(props: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <View
      testID={props.testID}
      onPress={props.disabled ? undefined : props.onPress}
      role="button"
      accessibilityState={{ disabled: !!props.disabled }}
      activeStyle={{ opacity: 0.72 }}
      class={`items-center justify-center rounded-xl px-4 py-3 ${
        props.primary
          ? props.disabled
            ? "bg-[#274033]"
            : "bg-[#C39B5F]"
          : "border border-[#2F4438] bg-[#0E1813]"
      }`}
    >
      <Text
        class={`text-[14px] font-semibold ${
          props.primary ? (props.disabled ? "text-[#7C8F82]" : "text-[#14100A]") : "text-[#DADFD9]"
        }`}
      >
        {props.label}
      </Text>
    </View>
  );
}

function ReplyButton(props: { reply: Reply; copied: boolean; onCopy: () => void }) {
  return (
    <View
      onPress={props.onCopy}
      role="button"
      activeStyle={{ opacity: 0.75 }}
      class={`rounded-xl border px-3 py-2 ${
        props.copied ? "border-[#C39B5F] bg-[#1E2A21]" : "border-[#2F4438] bg-[#0D1712]"
      }`}
    >
      <Text class="text-[11px] font-semibold tracking-[0.08em] text-[#C39B5F]">
        {props.copied ? "COPIED" : props.reply.label.toUpperCase()}
      </Text>
      <Text class="mt-1 text-[12px] leading-[18px] text-[#B9C4BD]">{props.reply.text}</Text>
    </View>
  );
}

function App() {
  const tab = signal<Tab>("parse");
  const draft = signal("");
  const order = signal<Order | null>(null);
  const status = signal("Mock mode is on. Paste an order or try a sample.");
  const tone = signal<StatusTone>("idle");
  const busy = signal(false);
  const mockMode = signal(true);
  const baseUrl = signal(DEFAULT_BASE_URL);
  const showSettings = signal(false);
  const copied = signal<string | null>(null);
  const sampleIndex = signal(0);

  // Settings persist on the device; storage is local, never a server.
  Storage.getItem("sauda.baseUrl").then((value) => {
    if (value) baseUrl.set(value);
  });
  Storage.getItem("sauda.mock").then((value) => {
    if (value === "0") mockMode.set(false);
  });

  function rememberMock(on: boolean) {
    mockMode.set(on);
    Storage.setItem("sauda.mock", on ? "1" : "0");
  }

  async function runParse(text: string) {
    if (busy()) return;
    const trimmed = text.trim();
    if (!trimmed) {
      tone.set("error");
      status.set("Paste an order first.");
      return;
    }
    busy.set(true);
    order.set(null);
    tone.set("idle");
    try {
      if (mockMode()) {
        status.set("Mock parse — no model involved.");
        await delay(320);
        order.set(parseMock(trimmed));
        tone.set("ok");
        status.set("Mock result. Turn Mock mode off in Settings to use llama-server.");
      } else {
        status.set("Parsing offline with sauda (Q4_K_M)…");
        const result = await parseWithModel(trimmed, baseUrl());
        order.set(result.order);
        tone.set("ok");
        status.set("Parsed on this device. No network request left the machine.");
      }
    } catch (err) {
      tone.set("error");
      status.set(err instanceof Error ? err.message : "Parse failed.");
    } finally {
      busy.set(false);
    }
  }

  function trySample() {
    const i = sampleIndex();
    const sample = MOCK_SAMPLES[i];
    sampleIndex.set((i + 1) % MOCK_SAMPLES.length);
    draft.set(sample.text);
    if (!mockMode()) rememberMock(true);
    runParse(sample.text);
  }

  async function copyReply(reply: Reply) {
    try {
      await Clipboard.writeText(reply.text);
      copied.set(reply.id);
      setTimeout(() => {
        if (copied() === reply.id) copied.set(null);
      }, 1800);
    } catch {
      tone.set("error");
      status.set("Could not reach the clipboard. Select the text and copy it.");
    }
  }

  const statusColor =
    tone() === "error" ? "#E8A0A0" : tone() === "ok" ? "#9FD3AE" : "#85948C";

  return (
    <View class="flex-1 items-center bg-[#080D0A]">
      <View class="flex-1 w-full max-w-[720px] px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <View class="flex-row items-center justify-between pt-4 pb-3">
          <View class="flex-row items-center gap-3">
            <View class="h-10 w-10 items-center justify-center rounded-2xl bg-[#C39B5F]">
              <Text class="text-[17px] font-bold text-[#14100A]">S</Text>
            </View>
            <View class="flex-col">
              <Text class="text-[20px] font-bold tracking-[-0.01em] text-[#F6F2E7]">Sauda</Text>
              <Text class="text-[11px] text-[#8C9A92]">The bazaar never goes offline.</Text>
            </View>
          </View>
          <View class="items-end gap-1">
            <View class="flex-row items-center gap-2 rounded-full border border-[#2A3D33] bg-[#0D1712] px-3 py-1">
              <View class="h-2 w-2 rounded-full bg-[#7FBF8E]" />
              <Text class="text-[10px] font-semibold tracking-[0.1em] text-[#C8D3CB]">ON DEVICE</Text>
            </View>
            <View onPress={() => showSettings.set(!showSettings())} role="button" class="px-2 py-1">
              <Text class="text-[11px] text-[#8C9A92]">{showSettings() ? "Close settings" : "Settings"}</Text>
            </View>
          </View>
        </View>

        {showSettings() && (
          <View class="mb-3 gap-3 rounded-2xl border border-[#2A3D33] bg-[#0E1813] p-3">
            <View class="gap-1">
              <Text class="text-[10px] font-semibold tracking-[0.12em] text-[#7E8F86]">LLAMA-SERVER BASE URL</Text>
              <View class="rounded-lg border border-[#2F4438] bg-[#0A120E] px-2">
                <Input
                  value={baseUrl()}
                  onChange={(e) => {
                    baseUrl.set(e.value);
                    Storage.setItem("sauda.baseUrl", e.value);
                  }}
                  placeholder={DEFAULT_BASE_URL}
                  autoCapitalize="none"
                  autoCorrect={false}
                  class="w-full py-2 text-[13px]"
                  style={{ color: INK, placeholderColor: "#5C6B63", fontSize: 13 }}
                />
              </View>
              <Text class="text-[11px] text-[#6E7E75]">
                Default {DEFAULT_BASE_URL}. On a phone over Wi-Fi use the laptop's LAN IP.
              </Text>
            </View>

            <View
              onPress={() => rememberMock(!mockMode())}
              role="switch"
              accessibilityState={{ checked: mockMode() }}
              class="flex-row items-center justify-between rounded-xl border border-[#2F4438] bg-[#0A120E] px-3 py-2"
            >
              <View class="flex-col">
                <Text class="text-[13px] font-semibold text-[#E7E3D8]">Mock mode</Text>
                <Text class="text-[11px] text-[#7E8F86]">4 built-in orders, no model needed.</Text>
              </View>
              <View class={`h-6 w-11 justify-center rounded-full px-1 ${mockMode() ? "bg-[#C39B5F]" : "bg-[#32443A]"}`}>
                <View class={`h-4 w-4 rounded-full bg-[#0A120E] ${mockMode() ? "self-end" : "self-start"}`} />
              </View>
            </View>

            <Text class="text-[11px] text-[#6E7E75]">
              Model "sauda" · temperature 0.2 · response_format json_object · thinking off
            </Text>
          </View>
        )}

        <View class="flex-row gap-1 rounded-2xl border border-[#22332A] bg-[#0C1511] p-1">
          <TabButton label="Parse" active={tab() === "parse"} onPress={() => tab.set("parse")} />
          <TabButton label="Varieties" active={tab() === "varieties"} onPress={() => tab.set("varieties")} />
        </View>

        <Scroll class="flex-1 mt-3" contentClass="gap-4 pb-8">
          {tab() === "parse" && (
            <View class="gap-4">
              <View class="gap-2">
                <View class="flex-row items-center justify-between">
                  <Text class="text-[11px] font-semibold tracking-[0.12em] text-[#7E8F86]">PASTE ORDER</Text>
                  <Text class="text-[10px] text-[#5F6F66]">Roman Urdu · اردو · 中文 · Español</Text>
                </View>
                <View class={`rounded-2xl border bg-[#0D1712] p-3 ${busy() ? "border-[#3E5A49]" : "border-[#2A3D33]"}`}>
                  <Input
                    testID="draft-input"
                    multiline
                    value={draft()}
                    onChange={(e) => draft.set(e.value)}
                    placeholder="e.g. salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC"
                    autoCapitalize="sentences"
                    class="w-full min-h-[120px] text-[15px]"
                    style={{ color: INK, placeholderColor: "#5C6B63", fontSize: 15, lineHeight: 22 }}
                  />
                </View>
                <View class="flex-row gap-2">
                  <View class="flex-1">
                    <ActionButton
                      testID="parse-button"
                      label={busy() ? "Parsing…" : "Parse"}
                      primary
                      disabled={busy()}
                      onPress={() => runParse(draft())}
                    />
                  </View>
                  <View class="flex-1">
                    <ActionButton label="Try a sample" onPress={trySample} disabled={busy()} />
                  </View>
                  <View class="w-[92px]">
                    <ActionButton
                      label="Clear"
                      disabled={busy()}
                      onPress={() => {
                        draft.set("");
                        order.set(null);
                        tone.set("idle");
                        status.set("Ready.");
                      }}
                    />
                  </View>
                </View>
              </View>

              <View class="flex-row items-start gap-2 px-1">
                <View class={`mt-[6px] h-[6px] w-[6px] rounded-full ${tone() === "error" ? "bg-[#E8A0A0]" : tone() === "ok" ? "bg-[#7FBF8E]" : "bg-[#6E7E75]"}`} />
                <Text testID="status-line" class="flex-1 text-[12px] leading-[18px]" style={{ color: statusColor }}>
                  {status()}
                </Text>
              </View>

              {order() !== null && (
                <View class="gap-3">
                  <OrderCard order={order() as Order} />
                  <View class="gap-2">
                    <Text class="text-[11px] font-semibold tracking-[0.12em] text-[#7E8F86]">
                      ONE-TAP REPLY · IN THE SENDER'S LANGUAGE
                    </Text>
                    {buildReplies(order() as Order).map((reply) => (
                      <ReplyButton
                        reply={reply}
                        copied={copied() === reply.id}
                        onCopy={() => copyReply(reply)}
                      />
                    ))}
                    <Text class="text-[10px] text-[#5F6F66]">
                      Templates only. Values come from the card; missing fields are never invented.
                    </Text>
                  </View>
                </View>
              )}

              <View class="mt-2 gap-2 rounded-2xl border border-[#1F2E26] bg-[#0A120E] p-3">
                <Text class="text-[11px] font-semibold tracking-[0.1em] text-[#7E8F86]">HOW IT RUNS</Text>
                <Text class="text-[12px] leading-[18px] text-[#8C9A92]">
                  llama.cpp serves a Q4_K_M Qwen3.5-0.8B LoRA on 127.0.0.1:8080. The app sends the message,
                  gets strict JSON back and draws this card. Airplane mode stays on.
                </Text>
              </View>
            </View>
          )}

          {tab() === "varieties" && <Varieties />}
        </Scroll>

        <View class="flex-row items-center justify-between border-t border-[#1D2B23] py-3">
          <Text class="text-[10px] text-[#5F6F66]">Sauda means "the deal" in the bazaar, "passion" in Urdu poetry.</Text>
          <Text class="text-[10px] text-[#5F6F66]">v1.0</Text>
        </View>
      </View>
    </View>
  );
}

mount(App);
