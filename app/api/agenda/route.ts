import { NextResponse } from "next/server";
import { rodarAgenda, statusAgenda } from "@/lib/agenda";
import { rodarFollowups } from "@/lib/followup";

export const dynamic = "force-dynamic";

/** Situação da fila de abordagens automáticas. */
export async function GET() {
  try {
    return NextResponse.json(await statusAgenda());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** Um "tique": o painel aberto chama a cada minuto. Manda no máximo uma abordagem se for a hora. */
export async function POST() {
  try {
    const agenda = await rodarAgenda();
    // Follow-up só quando a abordagem não mandou nada agora (uma mensagem por tique).
    const followup = agenda.enviado ? {} : await rodarFollowups();
    return NextResponse.json({ ...agenda, followup });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
