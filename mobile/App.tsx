import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as FileSystem from "expo-file-system/legacy";
import * as Clipboard from "expo-clipboard";
import * as Speech from "expo-speech";
import { initLlama, LlamaContext } from "llama.rn";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MODEL_URL =
  "https://huggingface.co/giove7/sauda-qwen3.5-0.8b-rice-trade/resolve/main/Qwen3.5-0.8B.Q4_K_M.gguf";
const MODEL_FILE = "Qwen3.5-0.8B.Q4_K_M.gguf";
const SYSTEM_PROMPT =
  "You are Sauda. Extract the rice-trade order. Output ONLY valid JSON matching the schema. null for missing fields. Never invent values.";
const CHAT_PROMPT =
  "You are Sauda, a concise offline rice-trade assistant. Answer in the user's language about rice varieties (1121 Steam, Super Basmati, KSK-133, IRRI-6, parboiled), ports (Karachi, Port Qasim, Valencia, Shanghai), incoterms (FOB, CIF, EXW), and payments (LC, TT, Easypaisa, JazzCash).";

const SAMPLES = [
  { flag: "🇵🇰", code: "ur", lang: "Roman Urdu", text: "salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC, jaldi confirm karo" },
  { flag: "🇵🇰", code: "ur", lang: "Roman Urdu", text: "assalam o alaikum mujhe chahiye super basmati 2 containers FOB qasim port 31 december tak" },
  { flag: "🇨🇳", code: "zh", lang: "中文", text: "你好，我们需要100吨IRRI-6大米，CIF上海，12月20日前信用证付款" },
  { flag: "🇪🇸", code: "es", lang: "Español", text: "Hola, necesitamos 25 MT de arroz parboiled FOB Valencia para el 18 de diciembre por TT" },
];

const UI_TEXT: Record<string, {
  step1: string; step2: string; desc1: string; desc2: string;
  dlBtn: string; dlBusy: string; loadBtn: string; loadBusy: string;
  orderTab: string; chatTab: string;
  hintOrder: string; hintChat: string; placeholder: string;
}> = {
  ur: {
    step1: "QADAM 1 / 2 • MODEL DOWNLOAD KAREIN",
    step2: "QADAM 2 / 2 • MODEL LOAD KAREIN",
    desc1: "Qwen3.5-0.8B (547 MB) aik dafa download karein, phir 100% offline chalayein.",
    desc2: "Model phone mein tayyar hai. Shuru karne ke liye Load Model dabayein.",
    dlBtn: "1. Model Download (547 MB)", dlBusy: "Download ho raha hai...",
    loadBtn: "2. Model Load Karein", loadBusy: "Load ho raha hai...",
    orderTab: "Order (JSON)", chatTab: "Chat (Madad)",
    hintOrder: "SHOR MEIN TEXT BEHTAR HAI • ORDER CHUNEIN",
    hintChat: "CHAWAL TIJARAT KE BAARE MEIN POOCHEIN • OFFLINE",
    placeholder: "WhatsApp order yahan likhein...",
  },
  zh: {
    step1: "第 1 步 • 下载本地模型",
    step2: "第 2 步 • 加载离线模型",
    desc1: "下载一次 Qwen3.5-0.8B (547 MB)，即可 100% 离线使用。",
    desc2: "模型已就绪，点击下方加载模型开始使用。",
    dlBtn: "1. 下载模型 (547 MB)", dlBusy: "正在下载...",
    loadBtn: "2. 加载模型", loadBusy: "正在加载...",
    orderTab: "订单 (JSON)", chatTab: "助手对话",
    hintOrder: "嘈杂环境适用文字模式 • 点击示例订单",
    hintChat: "离线咨询大米贸易问题",
    placeholder: "粘贴 WhatsApp 订单消息...",
  },
  es: {
    step1: "PASO 1 DE 2 • DESCARGAR MODELO",
    step2: "PASO 2 DE 2 • ACTIVAR MODELO",
    desc1: "Descarga Qwen3.5-0.8B (547 MB) una sola vez para usar Sauda 100% sin internet.",
    desc2: "Modelo listo en tu teléfono. Toca 'Cargar Modelo' para iniciar.",
    dlBtn: "1. Descargar Modelo (547 MB)", dlBusy: "Descargando...",
    loadBtn: "2. Cargar Modelo", loadBusy: "Cargando...",
    orderTab: "Orden (JSON)", chatTab: "Chat (Asistente)",
    hintOrder: "MODO TEXTO IDEAL SI HAY RUIDO • TOCA UNA ORDEN",
    hintChat: "PREGUNTA SOBRE ARROZ Y COMERCIO • OFFLINE",
    placeholder: "Pega o escribe la orden de WhatsApp...",
  },
};

type Order = {
  lang?: string | null;
  buyer_country?: string | null;
  variety?: string | null;
  grade?: string | null;
  quantity?: number | null;
  unit?: string | null;
  destination_port?: string | null;
  incoterm?: string | null;
  deadline?: string | null;
  payment?: string | null;
  original_message?: string | null;
};

function buildReplies(order: Order): { label: string; text: string }[] {
  const v = order.variety ?? "rice";
  const q = order.quantity != null ? `${order.quantity} ${order.unit ?? ""}`.trim() : "order";
  const p = order.destination_port ?? "port";
  if (order.lang === "zh") {
    return [
      { label: "确认收到", text: `收到您的订单：${q} ${v}，目的港${p}。正在核实船期与报价。` },
      { label: "询问付款", text: `请确认${v} (${q}) 的付款方式及最晚装运日期。` },
      { label: "无法供货", text: `抱歉，目前${v}库存紧张，建议改期或更换品种。` },
    ];
  }
  if (order.lang === "es") {
    return [
      { label: "Confirmar", text: `Recibido su pedido: ${q} de ${v} hacia ${p}. Confirmamos disponibilidad hoy.` },
      { label: "Pedir detalle", text: `Por favor confirme incoterm, fecha límite y forma de pago para ${q} de ${v}.` },
      { label: "Sin stock", text: `Disculpe, no tenemos ${v} disponible para esa fecha; podemos cotizar alternativa.` },
    ];
  }
  if (order.lang === "ur") {
    return [
      { label: "تصدیق", text: `آپ کا آرڈر موصول ہوا: ${q} ${v}، بندرگاہ ${p}۔ ہم جلد قیمت اور شپمنٹ کی تصدیق کرتے ہیں۔` },
      { label: "تفصیل", text: `براہ کرم ${v} (${q}) کے لیے ادائیگی کا طریقہ اور آخری تاریخ کنفرم کریں۔` },
      { label: "معذرت", text: `معذرت، فی الحال ${v} دستیاب نہیں ہے۔ متبادل ورائٹی کے لیے رابطہ کریں۔` },
    ];
  }
  return [
    { label: "Confirm", text: `Ji bhai, order note kar liya: ${q} ${v} (${p}). Rate aur schedule abhi bhej raha hoon.` },
    { label: "Clarify", text: `Bhai ${v} (${q}) ke liye payment terms aur final deadline confirm kar dein.` },
    { label: "Out of stock", text: `Maaf kijiye bhai, ${v} abhi ready nahi hai; alternate variety bhejoon?` },
  ];
}

export default function App() {
  const modelPath = `${FileSystem.documentDirectory}${MODEL_FILE}`;
  const llamaRef = useRef<LlamaContext | null>(null);

  const [modelReady, setModelReady] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dlMb, setDlMb] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Checking local model...");
  const [draft, setDraft] = useState("");
  const [sentText, setSentText] = useState<string | null>(null);
  const [sampleIdx, setSampleIdx] = useState(0);
  const [mode, setMode] = useState<"order" | "chat">("order");
  const [chatReply, setChatReply] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  useEffect(() => {
    FileSystem.getInfoAsync(modelPath).then((info) => {
      if (info.exists && (info.size ?? 0) > 100_000_000) {
        setModelReady(true);
        setStatus("Model on device. Tap Load Model.");
      } else {
        setModelReady(false);
        setStatus("Download Qwen3.5-0.8B (~547 MB) to run offline.");
      }
    });
    return () => {
      llamaRef.current?.release();
    };
  }, []);

  async function downloadModel() {
    if (downloading) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setDownloading(true);
    setProgress(0);
    setDlMb(0);
    setStatus("Downloading Qwen3.5-0.8B Q4_K_M...");
    try {
      const resumable = FileSystem.createDownloadResumable(
        MODEL_URL,
        modelPath,
        {},
        (p) => {
          setDlMb(Math.round(p.totalBytesWritten / (1024 * 1024)));
          if (p.totalBytesExpectedToWrite > 0) {
            setProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
          }
        }
      );
      const res = await resumable.downloadAsync();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      if (res && res.status === 200) {
        setModelReady(true);
        setStatus("Downloaded! Tap Load Model.");
      } else {
        setStatus(`Download failed (HTTP ${res?.status ?? "?"}).`);
      }
    } catch (e: any) {
      setStatus(`Download error: ${e?.message ?? String(e)}`);
    } finally {
      setDownloading(false);
    }
  }

  async function loadModel() {
    if (busy || modelLoaded) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setBusy(true);
    setStatus("Loading Qwen3.5-0.8B (llama.cpp)...");
    try {
      const ctx = await initLlama({ model: modelPath, n_ctx: 1024, n_threads: 4 });
      llamaRef.current = ctx;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setModelLoaded(true);
      setStatus("100% offline • Ready");
    } catch (e: any) {
      setStatus(`Load error: ${e?.message ?? String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function parseOrder(overrideText?: string) {
    if (!llamaRef.current || busy) return;
    const text = (overrideText ?? draft).trim();
    if (!text) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSentText(text);
    setDraft("");
    setChatReply(null);
    setOrder(null);
    setBusy(true);
    setStatus(mode === "order" ? "Extracting 11-key JSON..." : "Thinking offline...");
    const t0 = Date.now();
    try {
      const res = await llamaRef.current.completion({
        messages: [
          { role: "system", content: mode === "order" ? SYSTEM_PROMPT : CHAT_PROMPT },
          { role: "user", content: text },
        ],
        n_predict: 256,
        temperature: mode === "order" ? 0 : 0.4,
        stop: ["<|im_end|>", "<|endoftext|>"],
      });
      const out = (res.text ?? "").trim();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      if (mode === "order") {
        const match = out.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(match ? match[0] : out) as Order;
        setOrder(parsed);
      } else {
        setChatReply(out);
      }
      setStatus(`Done in ${((Date.now() - t0) / 1000).toFixed(2)}s • Offline`);
    } catch (e: any) {
      setStatus(`Error: ${e?.message ?? String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  function handlePlus() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSentText(null);
    setOrder(null);
    setChatReply(null);
    setCopiedIdx(null);
    setDraft("");
  }

  const replies = order ? buildReplies(order) : [];
  const ui = UI_TEXT[SAMPLES[sampleIdx].code] ?? UI_TEXT.es;

  return (
    <LinearGradient colors={["#061A14", "#0B2920", "#134232"]} style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#061A14" />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Muse-style Floating Liquid Glass Header */}
          <View style={styles.headerWrap}>
            <BlurView intensity={35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.headerPill}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setSampleIdx((sampleIdx + 1) % SAMPLES.length);
                }}
              >
                <Text style={styles.iconBtnText}>{SAMPLES[sampleIdx].flag}</Text>
              </TouchableOpacity>
              <View style={styles.avatarWrap}>
                <Image source={require("./assets/icon.png")} style={styles.avatar} />
                <View style={styles.namePill}>
                  <Text style={styles.namePillText}>Sauda</Text>
                </View>
              </View>
              <View style={styles.statusPill}>
                <View style={[styles.dot, { backgroundColor: modelLoaded ? "#5CE08A" : "#C8A96A" }]} />
                <Text style={styles.statusPillText}>{modelLoaded ? "READY" : "OFFLINE"}</Text>
              </View>
            </BlurView>
          </View>

          <ScrollView
            contentContainerStyle={styles.chatBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Model Setup / Centered Onboarding Card (replaces suggestions until loaded) */}
            {!modelLoaded && (
              <View style={styles.centerWrap}>
                <BlurView intensity={35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.glassCard}>
                  <View style={styles.dlHeader}>
                    <Text style={styles.cardTitle}>
                      {!modelReady ? ui.step1 : ui.step2}
                    </Text>
                    {downloading && <Text style={styles.dlPct}>{Math.round(progress * 100)}%</Text>}
                  </View>
                  <Text style={styles.onboardTitle}>
                    {!modelReady ? ui.desc1 : ui.desc2}
                  </Text>
                  <Text style={styles.statusText}>{status}</Text>
                  {downloading && (
                    <View style={styles.dlWrap}>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
                      </View>
                      <Text style={styles.dlSub}>{dlMb} / 547 MB</Text>
                    </View>
                  )}
                  {!modelReady ? (
                    <TouchableOpacity
                      style={[styles.goldBtn, downloading && styles.disabled]}
                      onPress={downloadModel}
                      disabled={downloading}
                    >
                      <Text style={styles.goldBtnText}>
                        {downloading ? ui.dlBusy : ui.dlBtn}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.goldBtn, busy && styles.disabled]}
                      onPress={loadModel}
                      disabled={busy}
                    >
                      <Text style={styles.goldBtnText}>{busy ? ui.loadBusy : ui.loadBtn}</Text>
                    </TouchableOpacity>
                  )}
                </BlurView>
              </View>
            )}

            {/* Mode Switch: Order (JSON) vs Chat */}
            {modelLoaded && (
              <View style={styles.modeRow}>
                <TouchableOpacity
                  style={[styles.modePill, mode === "order" && styles.modeActive]}
                  onPress={() => setMode("order")}
                >
                  <Text style={[styles.modeText, mode === "order" && styles.modeTextActive]}>{ui.orderTab}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modePill, mode === "chat" && styles.modeActive]}
                  onPress={() => setMode("chat")}
                >
                  <Text style={[styles.modeText, mode === "chat" && styles.modeTextActive]}>{ui.chatTab}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Empty-state Suggestion Cards in the center (only after model is loaded) */}
            {modelLoaded && !sentText && !order && !chatReply && (
              <View style={styles.suggestionsWrap}>
                <Text style={styles.suggestionsTitle}>
                  {mode === "order" ? ui.hintOrder : ui.hintChat}
                </Text>
                {SAMPLES.map((s, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => {
                      setSampleIdx(idx);
                      if (modelLoaded) {
                        parseOrder(s.text);
                      } else {
                        setDraft(s.text);
                      }
                    }}
                  >
                    <BlurView intensity={25} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.suggestionCard}>
                      <Text style={styles.suggestionLang}>{s.flag}  {s.lang}</Text>
                      <Text style={styles.suggestionText} numberOfLines={2}>{s.text}</Text>
                    </BlurView>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* User WhatsApp Message Bubble (right) */}
            {sentText && (
              <View style={styles.userBubble}>
                <Text style={styles.userBubbleText}>{sentText}</Text>
              </View>
            )}

            {/* Assistant Chat Reply */}
            {chatReply && (
              <BlurView intensity={35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.glassCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>SAUDA ASSISTANT • OFFLINE</Text>
                  <TouchableOpacity onPress={() => { Speech.stop(); Speech.speak(chatReply); }}>
                    <Text style={styles.linkText}>🔊 Listen</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.onboardTitle}>{chatReply}</Text>
              </BlurView>
            )}

            {/* Assistant Extracted Order Card */}
            {order && (
              <BlurView intensity={35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.glassCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>EXTRACTED ORDER • {order.lang?.toUpperCase() ?? "JSON"}</Text>
                  <Text style={styles.cardSub}>{status}</Text>
                </View>
                <View style={styles.grid}>
                  {[
                    ["Variety", order.variety],
                    ["Quantity", order.quantity != null ? `${order.quantity} ${order.unit ?? ""}`.trim() : null],
                    ["Port", order.destination_port],
                    ["Incoterm", order.incoterm],
                    ["Deadline", order.deadline],
                    ["Payment", order.payment],
                  ].map(([k, v]) => (
                    <View key={String(k)} style={styles.kv}>
                      <Text style={styles.kLabel}>{k}</Text>
                      <Text style={styles.kVal}>{v ?? "null"}</Text>
                    </View>
                  ))}
                </View>
              </BlurView>
            )}

            {/* One-tap replies */}
            {replies.map((r, i) => (
              <TouchableOpacity
                key={r.label}
                onPress={async () => {
                  await Clipboard.setStringAsync(r.text);
                  setCopiedIdx(i);
                }}
              >
                <BlurView
                  intensity={25}
                  tint="dark"
                  experimentalBlurMethod="dimezisBlurView"
                  style={[styles.replyGlass, copiedIdx === i && styles.replyCopied]}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.replyLabel}>{copiedIdx === i ? "COPIED" : r.label.toUpperCase()}</Text>
                    <TouchableOpacity onPress={() => { Speech.stop(); Speech.speak(r.text); }}>
                      <Text style={styles.linkText}>🔊</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.replyText}>{r.text}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Floating Liquid Glass Input */}
          <View style={styles.footerWrap}>
            <BlurView intensity={40} tint="dark" experimentalBlurMethod="dimezisBlurView" style={styles.inputBar}>
              <TouchableOpacity style={styles.plusBtn} onPress={handlePlus}>
                <Text style={styles.plusText}>+</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                placeholder={ui.placeholder}
                placeholderTextColor="#89AC9C"
                multiline
              />
              <TouchableOpacity
                style={[styles.sendBtn, (!modelLoaded || busy || !draft.trim()) && styles.disabled]}
                onPress={() => parseOrder()}
                disabled={!modelLoaded || busy || !draft.trim()}
              >
                {busy ? <ActivityIndicator size="small" color="#061A14" /> : <Text style={styles.sendText}>↑</Text>}
              </TouchableOpacity>
            </BlurView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerWrap: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 28) + 8 : 10,
    paddingBottom: 4,
  },
  headerPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    overflow: "hidden",
    backgroundColor: "rgba(17, 54, 42, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnText: { fontSize: 18 },
  avatarWrap: { alignItems: "center" },
  avatar: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, borderColor: "#C8A96A" },
  namePill: {
    marginTop: -8,
    backgroundColor: "#0B2920",
    borderColor: "rgba(200,169,106,0.6)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  namePillText: { color: "#E6D5A7", fontSize: 10, fontWeight: "700" },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusPillText: { color: "#E6D5A7", fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  chatBody: { padding: 16, gap: 12, paddingBottom: 24, flexGrow: 1 },
  glassCard: {
    borderRadius: 24,
    padding: 16,
    overflow: "hidden",
    backgroundColor: "rgba(17, 54, 42, 0.52)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    gap: 10,
  },
  dlHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dlPct: { color: "#C8A96A", fontSize: 14, fontWeight: "700" },
  dlWrap: { gap: 4 },
  dlSub: { color: "#9AB5A8", fontSize: 11, textAlign: "right" },
  statusText: { color: "#E6D5A7", fontSize: 13 },
  progressTrack: { height: 8, backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: "#C8A96A", borderRadius: 4 },
  goldBtn: {
    backgroundColor: "#C8A96A",
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
  },
  goldBtnText: { color: "#061A14", fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.45 },
  centerWrap: { flex: 1, justifyContent: "center" },
  modeRow: { flexDirection: "row", gap: 8, justifyContent: "center" },
  modePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(17, 54, 42, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  modeActive: { backgroundColor: "#C8A96A", borderColor: "#C8A96A" },
  modeText: { color: "#E6D5A7", fontSize: 12, fontWeight: "700" },
  modeTextActive: { color: "#061A14" },
  onboardTitle: { color: "#F6F2E7", fontSize: 15, fontWeight: "600", lineHeight: 22 },
  suggestionsWrap: { flex: 1, justifyContent: "center", gap: 10, paddingVertical: 8 },
  suggestionsTitle: { color: "#C8A96A", fontSize: 11, fontWeight: "700", letterSpacing: 1, textAlign: "center", marginBottom: 4 },
  suggestionCard: {
    borderRadius: 18,
    padding: 12,
    overflow: "hidden",
    backgroundColor: "rgba(17, 54, 42, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    gap: 4,
  },
  suggestionLang: { color: "#E6D5A7", fontSize: 11, fontWeight: "700" },
  suggestionText: { color: "#F6F2E7", fontSize: 13, lineHeight: 18 },
  userBubble: {
    alignSelf: "flex-end",
    maxWidth: "85%",
    backgroundColor: "rgba(200, 169, 106, 0.22)",
    borderColor: "rgba(200, 169, 106, 0.45)",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userBubbleText: { color: "#F6F2E7", fontSize: 14, lineHeight: 20 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { color: "#C8A96A", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  cardSub: { color: "#9AB5A8", fontSize: 11 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kv: {
    width: "48%",
    backgroundColor: "rgba(6, 26, 20, 0.55)",
    borderColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderRadius: 14,
    padding: 9,
  },
  kLabel: { color: "#9AB5A8", fontSize: 10, textTransform: "uppercase" },
  kVal: { color: "#F6F2E7", fontSize: 13, fontWeight: "600", marginTop: 2 },
  replyGlass: {
    borderRadius: 18,
    padding: 12,
    overflow: "hidden",
    backgroundColor: "rgba(17, 54, 42, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  replyCopied: { borderColor: "#C8A96A" },
  replyLabel: { color: "#C8A96A", fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  replyText: { color: "#F6F2E7", fontSize: 13, marginTop: 3 },
  footerWrap: { paddingHorizontal: 16, paddingBottom: Platform.OS === "android" ? 20 : 14, paddingTop: 4 },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    overflow: "hidden",
    backgroundColor: "rgba(17, 54, 42, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
    gap: 8,
  },
  plusBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  plusText: { color: "#F6F2E7", fontSize: 18, fontWeight: "600" },
  input: { flex: 1, color: "#F6F2E7", fontSize: 14, maxHeight: 80, paddingVertical: 4 },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#C8A96A",
    alignItems: "center",
    justifyContent: "center",
  },
  sendText: { color: "#061A14", fontSize: 18, fontWeight: "700" },
});
