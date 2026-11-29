import { NextResponse } from "next/server";
import { janelaAberta, responder } from "@/lib/conversa";
import { getLead, listMessages, updateLead } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    let lead = await getLead(id);
    if (!lead) return NextResponse.json({ error: "Lead não encontrado." }, { status: 404 });
    if (lead.unread > 0) lead = (await updateLead(id, { unread: 0 })) ?? lead;
    return NextResponse.json({ lead, mensagens: await listMessages(id), janelaAberta: janelaAberta(lead) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const { body } = (await req.json().catch(() => ({}))) as { body?: string };
  if (!body?.trim()) return NextResponse.json({ error: "Escreva uma mensagem." }, { status: 400 });
  try {
    return NextResponse.json({ mensagem: await responder(id, body.trim().slice(0, 4000)) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
