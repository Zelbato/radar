import "server-only";
import { preencher, type Config } from "./config";
import { dentroDoHorario } from "./agenda";
import { usoDoDia } from "./conversa";
import { getConfig, gravarGuardado, lerGuardado } from "./settings";
import { addMessage, lastMessages, listLeads, updateLead } from "./store";
import type { Lead } from "./types";
import { sendModelo, sendText, whatsappMode } from "./whatsapp";

/**
 * Follow-up automático. Roda junto com o "tique" das abordagens (painel aberto ou cron).
 *
 * 1. Follow-up: quem foi abordado e não respondeu em X dias recebe mais uma mensagem.
 *    Como o cliente nunca respondeu, a janela de 24h está fechada: a Meta só aceita um MODELO
 *    aprovado (WHATSAPP_TEMPLATE_FOLLOWUP) e cobra por ele, como a primeira mensagem.
 * 2. Cutucão (grátis): o cliente parou de responder no meio da conversa com a IA. Perto de
 *    fechar a janela de 24h, manda um texto curto, que ainda é de graça.
 *
 * Só no horário das abordagens, uma mensagem por vez, com o mesmo intervalo aleatório.
 */

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const ID_ESTADO = "followup_estado";

type Estado = { proximo: string | null };

export const modeloFollowup = () => process.env.WHATSAPP_TEMPLATE_FOLLOWUP || "";

/** Quando este lead pode receber o próximo follow-up (null = não vai receber). */
export function proximoFollowup(lead: Lead, config: Config): Date | null {
  if (!config.followup_ativo || lead.status !== "abordado" || lead.last_inbound_at || lead.opted_out || !lead.whatsapp) return null;
  if ((lead.followups ?? 0) >= config.followup_max) return null;
  const base = lead.ultimo_followup_em ?? lead.last_message_at;
  return base ? new Date(new Date(base).getTime() + config.followup_dias * DIA) : null;
}

/** O cliente parou de responder e a janela de 24h está quase fechando? */
function precisaCutucao(lead: Lead, ultimaSaiu: string | undefined, agora: number) {
  if (lead.opted_out || !lead.whatsapp || lead.agente_pausado) return false;
  if (lead.status !== "respondeu" && lead.status !== "interessado") return false;
  if (!lead.last_inbound_at || !ultimaSaiu) return false;
  const desdeCliente = agora - new Date(lead.last_inbound_at).getTime();
  const desdeNos = agora - new Date(ultimaSaiu).getTime();
  const jaCutucou = lead.ultimo_followup_em && lead.ultimo_followup_em > lead.last_inbound_at;
  return desdeCliente >= 20 * HORA && desdeCliente < 23.5 * HORA && desdeNos >= 2 * HORA && !jaCutucou;
}

export interface ResultadoFollowup {
  enviado?: string;
  tipo?: "followup" | "cutucao";
  motivo?: string;
}

let ocupado = false;

export async function rodarFollowups(): Promise<ResultadoFollowup> {
  if (ocupado) return {};
  ocupado = true;
  try {
    const config = await getConfig();
    if (!config.followup_ativo && !config.cutucao_ativo) return {};
    if (!dentroDoHorario(config)) return { motivo: "fora do horário" };
    const estado = await lerGuardado<Estado>(ID_ESTADO, { proximo: null });
    if (estado.proximo && new Date(estado.proximo).getTime() > Date.now()) return { motivo: "aguardando intervalo" };

    const agora = Date.now();
    const leads = await listLeads();
    const espera = () => {
      const min = config.intervalo_min;
      const max = config.intervalo_max;
      return gravarGuardado<Estado>(ID_ESTADO, {
        proximo: new Date(Date.now() + (min + Math.random() * (max - min)) * 60_000).toISOString(),
      });
    };

    // 1. Cutucões (grátis e com prazo: a janela fecha em poucas horas).
    if (config.cutucao_ativo) {
      const conversando = leads.filter((l) => l.status === "respondeu" || l.status === "interessado");
      const ultimas = await lastMessages(conversando.map((l) => l.id));
      const alvo = conversando.find((l) => {
        const u = ultimas.get(l.id);
        return u?.direction === "out" && precisaCutucao(l, u.created_at, agora);
      });
      if (alvo) {
        await espera();
        const body = preencher(config.cutucao_texto, config, alvo);
        const { waMessageId } = await sendText(alvo.whatsapp!, body);
        const msg = await addMessage({
          lead_id: alvo.id,
          direction: "out",
          kind: "text",
          body,
          wa_message_id: waMessageId,
          status: whatsappMode() === "simulador" ? "delivered" : "sent",
          followup: true,
        });
        await updateLead(alvo.id, { ultimo_followup_em: msg.created_at, last_message_at: msg.created_at });
        return { enviado: alvo.name, tipo: "cutucao" };
      }
    }

    // 2. Follow-up de quem nunca respondeu (modelo pago da Meta).
    if (config.followup_ativo) {
      const prontos = leads
        .map((l) => ({ l, quando: proximoFollowup(l, config) }))
        .filter((x): x is { l: Lead; quando: Date } => !!x.quando && x.quando.getTime() <= agora)
        .sort((a, b) => a.quando.getTime() - b.quando.getTime());
      if (!prontos.length) return {};
      if (whatsappMode() === "meta" && !modeloFollowup()) return { motivo: "falta o modelo de follow-up" };
      if ((await usoDoDia()).restantes <= 0) return { motivo: "limite diário atingido" };

      const { l } = prontos[0];
      await espera();
      try {
        const { waMessageId } = await sendModelo(l.whatsapp!, modeloFollowup(), [l.name]);
        const msg = await addMessage({
          lead_id: l.id,
          direction: "out",
          kind: "template",
          body: preencher(config.followup_texto, config, l),
          wa_message_id: waMessageId,
          status: whatsappMode() === "simulador" ? "delivered" : "sent",
          followup: true,
        });
        await updateLead(l.id, {
          followups: (l.followups ?? 0) + 1,
          ultimo_followup_em: msg.created_at,
          last_message_at: msg.created_at,
        });
        return { enviado: l.name, tipo: "followup" };
      } catch (e) {
        // Não deu (número inválido, modelo recusado): não tenta de novo neste lead.
        await updateLead(l.id, {
          followups: config.followup_max,
          notes: [l.notes, `Follow-up não saiu: ${(e as Error).message}.`].filter(Boolean).join("\n"),
        });
        return { motivo: (e as Error).message };
      }
    }
    return {};
  } finally {
    ocupado = false;
  }
}

/** Resumo para a tela de Configurações. */
export async function statusFollowup() {
  const [config, leads] = await Promise.all([getConfig(), listLeads()]);
  const agora = Date.now();
  const datas = leads.map((l) => proximoFollowup(l, config)).filter((d): d is Date => !!d);
  return {
    modo: whatsappMode(),
    modelo: modeloFollowup(),
    prontos: datas.filter((d) => d.getTime() <= agora).length,
    agendados: datas.filter((d) => d.getTime() > agora).length,
    enviados: leads.reduce((n, l) => n + (l.followups ?? 0), 0),
  };
}
