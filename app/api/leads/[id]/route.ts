import { NextResponse } from "next/server";
import { parseBrazilPhone } from "@/lib/phone";
import { deleteLead, updateLead, type LeadPatch } from "@/lib/store";
import { STATUSES, type Lead, type LeadStatus } from "@/lib/types";

const FORMAS = ["assinatura", "inteiro", "inteiro_manutencao"] as const;

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    status?: string;
    notes?: string;
    phone?: string;
    deal_value?: number | string | null;
    valor_mensal?: number | string | null;
    plano?: string | null;
    pagamento?: string | null;
    agente_pausado?: boolean;
  };
  const patch: LeadPatch = {};
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status as LeadStatus)) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }
    patch.status = body.status as LeadStatus;
    // Guarda quando fechou, para o Início saber o faturamento de cada mês.
    patch.closed_at = patch.status === "fechado" ? new Date().toISOString() : null;
  }
  if (typeof body.agente_pausado === "boolean") {
    patch.agente_pausado = body.agente_pausado;
    if (!body.agente_pausado) patch.agente_resumo = null;
  }
  for (const campo of ["deal_value", "valor_mensal"] as const) {
    if (body[campo] === undefined) continue;
    const bruto = body[campo];
    const v = bruto === null || bruto === "" ? null : Number(bruto);
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1_000_000)) {
      return NextResponse.json({ error: "Valor inválido." }, { status: 400 });
    }
    patch[campo] = v === null ? null : Math.round(v * 100) / 100;
  }
  if (body.plano !== undefined) patch.plano = typeof body.plano === "string" && body.plano ? body.plano.slice(0, 40) : null;
  if (body.pagamento !== undefined) {
    if (body.pagamento !== null && !FORMAS.includes(body.pagamento as (typeof FORMAS)[number])) {
      return NextResponse.json({ error: "Forma de pagamento inválida." }, { status: 400 });
    }
    patch.pagamento = body.pagamento as Lead["pagamento"];
  }
  if (typeof body.notes === "string") patch.notes = body.notes.slice(0, 5000);
  if (typeof body.phone === "string") {
    // Corrigir o telefone (ou colocar o seu, para testar com o número de teste da Meta).
    const parsed = parseBrazilPhone(body.phone.trim() || null);
    Object.assign(patch, parsed);
  }
  try {
    const lead = await updateLead(id, patch);
    if (!lead) return NextResponse.json({ error: "Lead não encontrado." }, { status: 404 });
    return NextResponse.json({ lead });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    await deleteLead(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
