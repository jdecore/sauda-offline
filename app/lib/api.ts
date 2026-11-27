/**
 * llama.cpp client. No paid API, no SDK: one POST to the local llama-server.
 * BASE_URL is configurable in Settings; default http://127.0.0.1:8080.
 */

import { Order, SYSTEM_PROMPT, parseOrderText } from "./order";

export const DEFAULT_BASE_URL = "http://127.0.0.1:8080";
const TIMEOUT_MS = 30000;

interface ChatPayload {
  model: string;
  messages: { role: "system" | "user"; content: string }[];
  temperature: number;
  max_tokens: number;
  response_format?: { type: "json_object" };
  chat_template_kwargs?: { enable_thinking: boolean };
}

function buildPayload(text: string, withFormat: boolean): ChatPayload {
  const payload: ChatPayload = {
    model: "sauda",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: text },
    ],
    temperature: 0.2,
    max_tokens: 400,
    chat_template_kwargs: { enable_thinking: false },
  };
  if (withFormat) payload.response_format = { type: "json_object" };
  return payload;
}

async function post(baseUrl: string, payload: ChatPayload, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${baseUrl.replace(/\/+$/, "")}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export interface ParseResult {
  order: Order;
  raw: string;
}

export async function parseWithModel(text: string, baseUrl: string): Promise<ParseResult> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Paste an order first.");

  let lastError = "";
  // Newer llama-server builds accept response_format + chat_template_kwargs; older ones
  // reject unknown fields with 400, so we degrade gracefully instead of failing the demo.
  const attempts: ChatPayload[] = [
    buildPayload(trimmed, true),
    buildPayload(trimmed, false),
  ];
  for (const payload of attempts) {
    let response: Response;
    try {
      response = await post(baseUrl, payload, TIMEOUT_MS);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(
        message.toLowerCase().includes("abort")
          ? "The model took too long. Is llama-server running?"
          : `Cannot reach ${baseUrl}. Start llama-server first (Runbook E).`,
      );
    }
    if (!response.ok) {
      lastError = `HTTP ${response.status}`;
      if (response.status === 400 || response.status === 422) continue;
      const body = await response.text().catch(() => "");
      throw new Error(`llama-server answered ${response.status}. ${body.slice(0, 160)}`);
    }
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    if (!content) {
      lastError = "empty completion";
      continue;
    }
    return { order: parseOrderText(content, trimmed), raw: content };
  }
  throw new Error(`The model did not return usable JSON (${lastError || "no response"}).`);
}
