import { NextResponse } from "next/server";
import { getLeads, updateLead } from "@/lib/store";

/** Coloca ou tira leads da fila de abordagens automáticas. */
export async function POST(req: Request) {
  const { ids, naFila } = (await req.json().catch(() => ({}))) as { ids?: string[]; naFila?: boolean };
  if (!Array.isArray(ids) || !ids.length || typeof naFila !== "boolean") {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  try {
    const leads = await getLeads(ids.slice(0, 500));
    const agora = Date.now();
    let alterados = 0;
    for (const [i, l] of leads.entries()) {
      if (naFila && (l.status !== "novo" || !l.whatsapp || l.opted_out || l.na_fila_em)) continue;
      if (!naFila && !l.na_fila_em) continue;
      // +i ms mantém a ordem em que foram escolhidos.
      await updateLead(l.id, { na_fila_em: naFila ? new Date(agora + i).toISOString() : null });
      alterados++;
    }
    return NextResponse.json({ alterados });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
