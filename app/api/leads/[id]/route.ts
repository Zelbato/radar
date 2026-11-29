import { NextResponse } from "next/server";
import { parseBrazilPhone } from "@/lib/phone";
import { deleteLead, updateLead, type LeadPatch } from "@/lib/store";
import { STATUSES, type LeadStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { status?: string; notes?: string; phone?: string };
  const patch: LeadPatch = {};
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status as LeadStatus)) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }
    patch.status = body.status as LeadStatus;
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
