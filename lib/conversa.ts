import "server-only";
import { LIMITE_DIARIO, MENSAGEM_OPT_OUT, OPT_OUT_REGEX, textoDoModelo } from "./config";
import {
  addMessage,
  countTemplatesSince,
  findLeadByWhatsapp,
  getLead,
  getLeads,
  messageExists,
  updateLead,
} from "./store";
import { sendTemplate, sendText, whatsappMode } from "./whatsapp";
import type { Lead, Message } from "./types";

const JANELA_MS = 24 * 60 * 60 * 1000;

/** No simulador não existe confirmação de entrega, então já marcamos como entregue. */
const statusInicial = () => (whatsappMode() === "simulador" ? "delivered" : "sent") as Message["status"];

/** Meia-noite de hoje no horário de Brasília (sem horário de verão desde 2019). */
function inicioDoDia(): string {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return new Date(`${hoje}T00:00:00-03:00`).toISOString();
}

export async function usoDoDia() {
  const usadas = await countTemplatesSince(inicioDoDia());
  return { usadas, limite: LIMITE_DIARIO, restantes: Math.max(0, LIMITE_DIARIO - usadas) };
}

/** Pode mandar texto livre? Só dentro de 24h da última mensagem do cliente. */
export function janelaAberta(lead: Lead) {
  return !!lead.last_inbound_at && Date.now() - new Date(lead.last_inbound_at).getTime() < JANELA_MS;
}

function motivoParaNaoAbordar(lead: Lead): string | null {
  if (lead.opted_out) return "pediu para não receber mensagens";
  if (!lead.whatsapp) return "sem telefone";
  if (lead.status !== "novo") return "já foi abordado";
  return null;
}

export interface ResultadoAbordagem {
  enviados: number;
  pulados: { nome: string; motivo: string }[];
  uso: Awaited<ReturnType<typeof usoDoDia>>;
}

/** Manda a primeira mensagem (modelo) para os leads escolhidos, respeitando o limite diário. */
export async function abordar(ids: string[]): Promise<ResultadoAbordagem> {
  const leads = await getLeads(ids);
  let { restantes } = await usoDoDia();
  let enviados = 0;
  const pulados: ResultadoAbordagem["pulados"] = [];

  for (const lead of leads) {
    const motivo = motivoParaNaoAbordar(lead);
    if (motivo) {
      pulados.push({ nome: lead.name, motivo });
      continue;
    }
    if (restantes <= 0) {
      pulados.push({ nome: lead.name, motivo: "limite diário atingido" });
      continue;
    }
    try {
      const { waMessageId } = await sendTemplate(lead.whatsapp!, lead.name);
      const now = new Date().toISOString();
      await addMessage({
        lead_id: lead.id,
        direction: "out",
        kind: "template",
        body: textoDoModelo(lead.name),
        wa_message_id: waMessageId,
        status: statusInicial(),
      });
      await updateLead(lead.id, { status: "abordado", last_message_at: now });
      enviados++;
      restantes--;
    } catch (e) {
      pulados.push({ nome: lead.name, motivo: (e as Error).message });
    }
  }

  return { enviados, pulados, uso: await usoDoDia() };
}

/** Sua resposta digitada na tela de Conversas. */
export async function responder(leadId: string, body: string): Promise<Message> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  if (lead.opted_out) throw new Error("Esse contato pediu para não receber mensagens.");
  if (!lead.whatsapp) throw new Error("Esse lead não tem WhatsApp.");
  if (!janelaAberta(lead)) {
    throw new Error("A conversa está fechada: o WhatsApp só deixa responder até 24h depois da última mensagem do cliente.");
  }
  const { waMessageId } = await sendText(lead.whatsapp, body);
  const msg = await addMessage({
    lead_id: lead.id,
    direction: "out",
    kind: "text",
    body,
    wa_message_id: waMessageId,
    status: statusInicial(),
  });
  await updateLead(lead.id, { last_message_at: msg.created_at, unread: 0 });
  return msg;
}

/**
 * Mensagem que chegou do cliente (pelo webhook da Meta ou pelo simulador).
 * Move o card para "Respondeu" e trata o pedido de opt-out.
 */
export async function receber(opts: { from?: string; leadId?: string; body: string; waMessageId?: string }) {
  if (opts.waMessageId && (await messageExists(opts.waMessageId))) return null; // a Meta pode reenviar
  const lead = opts.leadId ? await getLead(opts.leadId) : opts.from ? await findLeadByWhatsapp(opts.from) : null;
  if (!lead) return null;

  const msg = await addMessage({
    lead_id: lead.id,
    direction: "in",
    kind: "text",
    body: opts.body,
    wa_message_id: opts.waMessageId ?? null,
    status: "received",
  });

  if (OPT_OUT_REGEX.test(opts.body)) {
    await updateLead(lead.id, {
      opted_out: true,
      status: "descartado",
      unread: lead.unread + 1,
      last_message_at: msg.created_at,
      last_inbound_at: msg.created_at,
    });
    // Confirma o descadastro (está dentro da janela de 24h, então é grátis).
    try {
      const { waMessageId } = await sendText(lead.whatsapp!, MENSAGEM_OPT_OUT);
      await addMessage({
        lead_id: lead.id,
        direction: "out",
        kind: "text",
        body: MENSAGEM_OPT_OUT,
        wa_message_id: waMessageId,
        status: statusInicial(),
      });
    } catch {
      // Se a confirmação falhar, o descadastro continua valendo.
    }
    return msg;
  }

  await updateLead(lead.id, {
    status: lead.status === "novo" || lead.status === "abordado" ? "respondeu" : lead.status,
    unread: lead.unread + 1,
    last_message_at: msg.created_at,
    last_inbound_at: msg.created_at,
  });
  return msg;
}
