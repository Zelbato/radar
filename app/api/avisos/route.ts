import { NextResponse } from "next/server";
import { janelaDoDono, testarAviso } from "@/lib/aviso";
import { getEstadoAvisos } from "@/lib/settings";
import { whatsappMode } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** Últimos avisos (o painel aberto mostra os novos) e se o seu número pode receber texto agora. */
export async function GET() {
  try {
    const estado = await getEstadoAvisos();
    return NextResponse.json({
      avisos: estado.avisos.slice(0, 10),
      janelaAte: janelaDoDono(estado.dono_ultima_msg),
      modo: whatsappMode(),
      modeloAviso: !!process.env.WHATSAPP_TEMPLATE_AVISO,
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** Botão "Mandar aviso de teste". */
export async function POST() {
  const aviso = await testarAviso();
  if (!aviso) return NextResponse.json({ error: "Não consegui registrar o aviso." }, { status: 500 });
  return NextResponse.json({ aviso });
}
