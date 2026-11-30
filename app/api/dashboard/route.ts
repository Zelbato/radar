import { NextResponse } from "next/server";
import { usoDoDia } from "@/lib/conversa";
import { listLeads, messagesSince } from "@/lib/store";
import type { Lead, LeadStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const FUSO = "America/Sao_Paulo";
const DIAS_GRAFICO = 14;

/** "2026-11-29" no horário de Brasília. */
const diaSP = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(d));

const RESPONDEU: LeadStatus[] = ["respondeu", "interessado", "fechado"];

/** Já recebeu a primeira mensagem (ou foi trabalhado na mão). */
const foiAbordado = (l: Lead) => l.status !== "novo" && !(l.status === "descartado" && !l.last_message_at);
const respondeu = (l: Lead) => !!l.last_inbound_at || RESPONDEU.includes(l.status);
const interessado = (l: Lead) => l.status === "interessado" || l.status === "fechado";
const dataFechamento = (l: Lead) => l.closed_at ?? l.updated_at;

export async function GET() {
  try {
    const hoje = diaSP(new Date());
    const inicioMes = new Date(`${hoje.slice(0, 7)}-01T00:00:00-03:00`).toISOString();

    // Dias do gráfico, do mais antigo para hoje.
    const dias: string[] = [];
    for (let i = DIAS_GRAFICO - 1; i >= 0; i--) {
      dias.push(diaSP(new Date(Date.now() - i * 24 * 60 * 60 * 1000)));
    }
    const inicioGrafico = new Date(`${dias[0]}T00:00:00-03:00`).toISOString();

    const [leads, mensagens, uso] = await Promise.all([listLeads(), messagesSince(inicioGrafico), usoDoDia()]);

    const abordados = leads.filter(foiAbordado);
    const responderam = abordados.filter(respondeu);
    const fechados = leads.filter((l) => l.status === "fechado");
    const fechadosMes = fechados.filter((l) => dataFechamento(l) >= inicioMes);
    const comValor = fechados.filter((l) => l.deal_value != null);
    const soma = (ls: Lead[]) => ls.reduce((t, l) => t + (l.deal_value ?? 0), 0);

    // Por dia: primeiras mensagens enviadas e quantos clientes diferentes responderam.
    const porDia = new Map(dias.map((d) => [d, { abordagens: 0, respostas: new Set<string>() }]));
    for (const m of mensagens) {
      const dia = porDia.get(diaSP(m.created_at));
      if (!dia) continue;
      if (m.direction === "out" && m.kind === "template") dia.abordagens++;
      if (m.direction === "in") dia.respostas.add(m.lead_id);
    }

    const nichos = new Map<string, { nicho: string; encontrados: number; abordados: number; responderam: number; fechados: number }>();
    for (const l of leads) {
      const n = nichos.get(l.niche) ?? { nicho: l.niche, encontrados: 0, abordados: 0, responderam: 0, fechados: 0 };
      n.encontrados++;
      if (foiAbordado(l)) n.abordados++;
      if (foiAbordado(l) && respondeu(l)) n.responderam++;
      if (l.status === "fechado") n.fechados++;
      nichos.set(l.niche, n);
    }

    const precisaDeVoce = leads
      .filter((l) => !l.opted_out && (l.unread > 0 || l.status === "interessado"))
      .sort((a, b) => (b.last_message_at ?? b.updated_at).localeCompare(a.last_message_at ?? a.updated_at))
      .slice(0, 6)
      .map((l) => ({
        id: l.id,
        nome: l.name,
        nicho: l.niche,
        cidade: l.city,
        status: l.status,
        naoLidas: l.unread,
        quando: l.last_message_at ?? l.updated_at,
      }));

    return NextResponse.json({
      mes: hoje.slice(0, 7),
      resumo: {
        faturamentoMes: soma(fechadosMes),
        fechadosMes: fechadosMes.length,
        fechadosMesSemValor: fechadosMes.filter((l) => l.deal_value == null).length,
        ticketMedio: comValor.length ? soma(comValor) / comValor.length : null,
        // Quanto entra todo mês: mensalidades das assinaturas + planos de manutenção.
        rendaMensal: fechados.reduce((t, l) => t + (l.valor_mensal ?? 0), 0),
        assinantes: fechados.filter((l) => l.pagamento === "assinatura" && l.valor_mensal).length,
        manutencoes: fechados.filter((l) => l.pagamento === "inteiro_manutencao" && l.valor_mensal).length,
        abordados: abordados.length,
        responderam: responderam.length,
        taxaResposta: abordados.length ? responderam.length / abordados.length : null,
        prontosParaAbordar: leads.filter((l) => l.status === "novo" && l.whatsapp && !l.opted_out).length,
      },
      uso,
      funil: [
        { etapa: "Encontrados", qtd: leads.length },
        { etapa: "Abordados", qtd: abordados.length },
        { etapa: "Responderam", qtd: responderam.length },
        { etapa: "Interessados", qtd: leads.filter(interessado).length },
        { etapa: "Fechados", qtd: fechados.length },
      ],
      dias: dias.map((d) => ({ dia: d, abordagens: porDia.get(d)!.abordagens, respostas: porDia.get(d)!.respostas.size })),
      nichos: [...nichos.values()].sort((a, b) => b.encontrados - a.encontrados),
      precisaDeVoce,
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
