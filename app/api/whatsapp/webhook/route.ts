import { createHmac, timingSafeEqual } from "crypto";
import { after, NextResponse } from "next/server";
import { agenteResponder } from "@/lib/agente";
import { ehODono, registrarMensagemDoDono } from "@/lib/aviso";
import { getConfig } from "@/lib/settings";

// Dá tempo para o agente de IA responder depois da mensagem chegar.
export const maxDuration = 60;
import { receber } from "@/lib/conversa";
import { updateMessageStatus } from "@/lib/store";
import type { MessageStatus } from "@/lib/types";

/**
 * Webhook da Meta. Configure no painel de desenvolvedor:
 *   URL: https://SEU-SITE.vercel.app/api/whatsapp/webhook
 *   Token de verificação: o mesmo valor de WHATSAPP_VERIFY_TOKEN
 *   Campo assinado: messages
 * Esta rota fica fora da senha do painel (a Meta não tem a senha);
 * a segurança vem da assinatura com WHATSAPP_APP_SECRET.
 */

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === token) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Token inválido", { status: 403 });
}

function assinaturaValida(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // em produção, exige a assinatura
  if (!header?.startsWith("sha256=")) return false;
  const esperado = createHmac("sha256", secret).update(raw).digest("hex");
  const recebido = header.slice(7);
  return recebido.length === esperado.length && timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado));
}

interface WebhookBody {
  entry?: {
    changes?: {
      value?: {
        messages?: { from: string; id: string; type: string; text?: { body: string }; button?: { text: string } }[];
        statuses?: { id: string; status: string; errors?: { title?: string; message?: string }[] }[];
      };
    }[];
  }[];
}

const STATUS_OK = new Set(["sent", "delivered", "read", "failed"]);

export async function POST(req: Request) {
  const raw = await req.text();
  if (!assinaturaValida(raw, req.headers.get("x-hub-signature-256"))) {
    return new Response("Assinatura inválida", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  try {
    const dono = (await getConfig()).aviso_whatsapp;
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const v = change.value ?? {};
        for (const m of v.messages ?? []) {
          const texto =
            m.text?.body ?? m.button?.text ?? `[${m.type === "audio" ? "áudio" : m.type === "image" ? "imagem" : m.type}]`;
          // Mensagem do seu próprio celular: não é cliente. Só abre a janela de 24h dos avisos.
          if (ehODono(m.from, dono)) {
            await registrarMensagemDoDono();
            continue;
          }
          const msg = await receber({ from: m.from, body: texto, waMessageId: m.id });
          // O agente de IA responde depois que a Meta recebe o "ok" (ela não espera a IA pensar).
          if (msg) after(() => agenteResponder(msg.lead_id, msg.id));
        }
        for (const s of v.statuses ?? []) {
          if (!STATUS_OK.has(s.status)) continue;
          const erro = s.errors?.[0]?.message ?? s.errors?.[0]?.title;
          await updateMessageStatus(s.id, s.status as MessageStatus, erro);
        }
      }
    }
  } catch (e) {
    console.error("webhook", e);
    // Responde 500 para a Meta tentar de novo depois.
    return NextResponse.json({ error: "erro ao processar" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
