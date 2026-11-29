import { NextResponse } from "next/server";
import { janelaAberta } from "@/lib/conversa";
import { lastMessages, listLeads } from "@/lib/store";
import { whatsappMode } from "@/lib/whatsapp";

export async function GET() {
  try {
    const leads = (await listLeads())
      .filter((l) => l.last_message_at)
      .sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? ""));
    const last = await lastMessages(leads.map((l) => l.id));
    return NextResponse.json({
      modo: whatsappMode(),
      naoLidas: leads.reduce((n, l) => n + (l.unread > 0 ? 1 : 0), 0),
      conversas: leads.map((l) => ({ lead: l, ultima: last.get(l.id) ?? null, janelaAberta: janelaAberta(l) })),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
