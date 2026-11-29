import { NextResponse } from "next/server";
import { abordar } from "@/lib/conversa";

export async function POST(req: Request) {
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: string[] };
  if (!Array.isArray(ids) || !ids.length) {
    return NextResponse.json({ error: "Escolha pelo menos um lead." }, { status: 400 });
  }
  try {
    return NextResponse.json(await abordar(ids.slice(0, 200)));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
