import "server-only";
import type { Config } from "./config";
import { abordar, usoDoDia } from "./conversa";
import { getConfig, getEstadoAgenda, saveEstadoAgenda } from "./settings";
import { listLeads, updateLead } from "./store";
import type { Lead } from "./types";

/**
 * Abordagens automáticas. A cada "tique" (o painel aberto chama a cada minuto, e um cron pode
 * chamar também), manda no máximo UMA primeira mensagem da fila, se estiver no horário,
 * dentro do limite do dia e se já passou o intervalo aleatório desde a última.
 */

const FUSO = "America/Sao_Paulo";
const DIAS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Dia da semana (0 = domingo), data "AAAA-MM-DD" e minutos desde a meia-noite, no horário de Brasília. */
function emBrasilia(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: FUSO,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return {
    diaSemana: DIAS.indexOf(p.weekday),
    data: `${p.year}-${p.month}-${p.day}`,
    minutos: Number(p.hour) * 60 + Number(p.minute),
  };
}

const minutosDe = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Brasília não tem horário de verão desde 2019: sempre -03:00. */
const instante = (data: string, hhmm: string) => new Date(`${data}T${hhmm}:00-03:00`);

export function dentroDoHorario(config: Config, agora = new Date()) {
  const b = emBrasilia(agora);
  return (
    config.agenda_dias.includes(b.diaSemana) &&
    b.minutos >= minutosDe(config.agenda_inicio) &&
    b.minutos < minutosDe(config.agenda_fim)
  );
}

/** Quando abre a próxima janela de horário (agora mesmo, se já estiver aberta). */
export function proximaJanela(config: Config, agora = new Date()): Date | null {
  if (dentroDoHorario(config, agora)) return agora;
  for (let i = 0; i <= 7; i++) {
    const dia = new Date(agora.getTime() + i * 24 * 60 * 60 * 1000);
    const b = emBrasilia(dia);
    if (!config.agenda_dias.includes(b.diaSemana)) continue;
    const abre = instante(b.data, config.agenda_inicio);
    if (abre > agora) return abre;
  }
  return null;
}

const naFila = (l: Lead) => !!l.na_fila_em && l.status === "novo" && !!l.whatsapp && !l.opted_out;

export type Situacao = "desligado" | "fila_vazia" | "fora_do_horario" | "limite_do_dia" | "aguardando" | "enviando";

export interface StatusAgenda {
  situacao: Situacao;
  fila: number;
  /** Quando deve sair a próxima abordagem (ou quando abre o próximo horário). */
  proxima: string | null;
  uso: Awaited<ReturnType<typeof usoDoDia>>;
}

export async function statusAgenda(): Promise<StatusAgenda> {
  const [config, leads, estado, uso] = await Promise.all([getConfig(), listLeads(), getEstadoAgenda(), usoDoDia()]);
  const fila = leads.filter(naFila).length;
  const agora = new Date();
  const base = { fila, uso };

  if (!config.agendamento_ativo) return { ...base, situacao: "desligado", proxima: null };
  if (!fila) return { ...base, situacao: "fila_vazia", proxima: null };
  if (!dentroDoHorario(config, agora)) {
    return { ...base, situacao: "fora_do_horario", proxima: proximaJanela(config, agora)?.toISOString() ?? null };
  }
  if (uso.restantes <= 0) {
    // Amanhã (ou no próximo dia permitido) depois da meia-noite.
    const amanha = new Date(instante(emBrasilia(agora).data, "23:59").getTime() + 60_000);
    return { ...base, situacao: "limite_do_dia", proxima: proximaJanela(config, amanha)?.toISOString() ?? null };
  }
  if (estado.proximo_envio && new Date(estado.proximo_envio) > agora) {
    return { ...base, situacao: "aguardando", proxima: estado.proximo_envio };
  }
  return { ...base, situacao: "enviando", proxima: agora.toISOString() };
}

let ocupado = false;

/** Um tique do agendamento. Devolve o que aconteceu, para mostrar na tela. */
export async function rodarAgenda(): Promise<StatusAgenda & { enviado?: string }> {
  if (ocupado) return statusAgenda();
  ocupado = true;
  try {
    const status = await statusAgenda();
    if (status.situacao !== "enviando") return status;

    const config = await getConfig();
    // Marca a próxima vez antes de enviar: dois tiques ao mesmo tempo não mandam duas mensagens.
    const min = config.intervalo_min;
    const max = config.intervalo_max;
    const espera = (min + Math.random() * (max - min)) * 60_000;
    await saveEstadoAgenda({ proximo_envio: new Date(Date.now() + espera).toISOString() });

    // Primeiro quem entrou na fila antes; celular antes de fixo.
    const fila = (await listLeads())
      .filter(naFila)
      .sort((a, b) => Number(b.is_mobile) - Number(a.is_mobile) || a.na_fila_em!.localeCompare(b.na_fila_em!));

    for (const lead of fila) {
      const r = await abordar([lead.id]);
      if (r.enviados) return { ...(await statusAgenda()), enviado: lead.name };
      // Não deu (número inválido, erro da Meta): tira da fila e tenta o próximo.
      await updateLead(lead.id, { na_fila_em: null, notes: anotar(lead, r.pulados[0]?.motivo) });
      if (r.pulados[0]?.motivo === "limite diário atingido") break;
    }
    return statusAgenda();
  } finally {
    ocupado = false;
  }
}

function anotar(lead: Lead, motivo?: string) {
  if (!motivo) return lead.notes;
  const linha = `Saiu da fila automática: ${motivo}.`;
  return lead.notes ? `${lead.notes}\n${linha}` : linha;
}
