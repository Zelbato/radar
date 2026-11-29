import { NextResponse } from "next/server";
import { deleteLead, updateLead } from "@/lib/store";
import { STATUSES, type LeadStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { status?: string; notes?: string };
  const patch: { status?: LeadStatus; notes?: string } = {};
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status as LeadStatus)) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }
    patch.status = body.status as LeadStatus;
  }
  if (typeof body.notes === "string") patch.notes = body.notes.slice(0, 5000);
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
