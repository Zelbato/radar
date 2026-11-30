import { NextResponse } from "next/server";
import { modoAgente } from "@/lib/agente";
import { usoGoogle } from "@/lib/cotaGoogle";
import { getConfig, saveConfig, validar } from "@/lib/settings";
import { storageMode } from "@/lib/store";
import { whatsappMode } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** O que está ligado no .env. Só diz sim ou não: nenhuma chave sai daqui. */
function conexoes() {
  const env = process.env;
  return {
    google: !!env.GOOGLE_PLACES_API_KEY,
    whatsapp: whatsappMode(),
    modelo: env.WHATSAPP_TEMPLATE ?? "hello_world",
    webhook: !!env.WHATSAPP_VERIFY_TOKEN,
    webhookProtegido: !!env.WHATSAPP_APP_SECRET,
    banco: storageMode(),
    senha: !!env.PAINEL_SENHA,
    agente: modoAgente(),
    modeloIa: env.ANTHROPIC_MODEL || "claude-opus-5-5",
  };
}

export async function GET() {
  try {
    const [config, google] = await Promise.all([getConfig(), usoGoogle()]);
    return NextResponse.json({ config, conexoes: conexoes(), usoGoogle: google });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const r = validar(body);
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: 400 });
  try {
    await saveConfig(r.config);
    return NextResponse.json({ config: r.config });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
