import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { rodarAgenda } from "@/lib/agenda";
import { rodarFollowups } from "@/lib/followup";

export const dynamic = "force-dynamic";

/**
 * Para as abordagens saírem mesmo com o painel fechado. Um serviço de cron (ex.: cron-job.org,
 * grátis) chama a cada minuto:
 *   https://SEU-SITE.vercel.app/api/agenda/cron?chave=SEU_CRON_SECRET
 * (ou com o cabeçalho Authorization: Bearer SEU_CRON_SECRET, que é o que o cron da Vercel manda).
 * Fica fora da senha do painel; a proteção é o CRON_SECRET.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "Configure CRON_SECRET no .env." }, { status: 503 });
  const recebido =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? new URL(req.url).searchParams.get("chave") ?? "";
  const a = Buffer.from(recebido);
  const b = Buffer.from(segredo);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Chave inválida." }, { status: 401 });
  }
  try {
    const r = await rodarAgenda();
    const f = r.enviado ? {} : await rodarFollowups();
    return NextResponse.json({ situacao: r.situacao, enviado: r.enviado ?? null, fila: r.fila, followup: f });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
