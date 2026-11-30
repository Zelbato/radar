import "server-only";
import { randomUUID } from "crypto";

/**
 * Envio pela API oficial do WhatsApp (Meta Cloud API).
 * Sem WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID, roda no modo simulador:
 * nada sai de verdade e você responde como o cliente dentro do painel.
 */

const GRAPH = "https://graph.facebook.com/v21.0";

export function whatsappMode(): "meta" | "simulador" {
  return process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID ? "meta" : "simulador";
}

export interface SendResult {
  waMessageId: string;
}

async function call(payload: Record<string, unknown>): Promise<SendResult> {
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string; error_user_msg?: string; code?: number };
  };
  if (!res.ok || !data.messages?.[0]?.id) {
    const e = data.error;
    throw new Error(e?.error_user_msg || e?.message || `WhatsApp respondeu ${res.status}`);
  }
  return { waMessageId: data.messages[0].id };
}

/** Primeira mensagem: precisa ser um modelo aprovado pela Meta. */
export async function sendTemplate(to: string, businessName: string): Promise<SendResult> {
  if (whatsappMode() === "simulador") return { waMessageId: `sim-${randomUUID()}` };
  const name = process.env.WHATSAPP_TEMPLATE ?? "hello_world";
  // O modelo de exemplo da Meta (hello_world) é em inglês e não tem variáveis.
  const isSample = name === "hello_world";
  return call({
    to,
    type: "template",
    template: {
      name,
      language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? (isSample ? "en_US" : "pt_BR") },
      ...(isSample ? {} : { components: [{ type: "body", parameters: [{ type: "text", text: businessName }] }] }),
    },
  });
}

/** Modelo aprovado com variáveis {{1}}, {{2}}... A Meta não aceita quebra de linha nas variáveis. */
export async function sendModelo(to: string, name: string, variaveis: string[]): Promise<SendResult> {
  if (whatsappMode() === "simulador") return { waMessageId: `sim-${randomUUID()}` };
  return call({
    to,
    type: "template",
    template: {
      name,
      language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "pt_BR" },
      components: [
        {
          type: "body",
          parameters: variaveis.map((v) => ({ type: "text", text: v.replace(/\s+/g, " ").trim().slice(0, 900) || "-" })),
        },
      ],
    },
  });
}

/** Texto livre: só funciona até 24h depois da última mensagem do cliente (regra da Meta). */
export async function sendText(to: string, body: string): Promise<SendResult> {
  if (whatsappMode() === "simulador") return { waMessageId: `sim-${randomUUID()}` };
  return call({ to, type: "text", text: { body, preview_url: true } });
}
