import { NextResponse } from "next/server";
import { receber } from "@/lib/conversa";
import { whatsappMode } from "@/lib/whatsapp";

/** Só no modo simulador: finge que o cliente respondeu no WhatsApp. */
export async function POST(req: Request) {
  if (whatsappMode() !== "simulador") {
    return NextResponse.json({ error: "O simulador só funciona sem a API do WhatsApp configurada." }, { status: 400 });
  }
  const { leadId, body } = (await req.json().catch(() => ({}))) as { leadId?: string; body?: string };
  if (!leadId || !body?.trim()) return NextResponse.json({ error: "Escreva a resposta do cliente." }, { status: 400 });
  try {
    const msg = await receber({ leadId, body: body.trim() });
    if (!msg) return NextResponse.json({ error: "Lead não encontrado." }, { status: 404 });
    return NextResponse.json({ mensagem: msg });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
