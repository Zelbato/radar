import { NextResponse } from "next/server";
import { usoDoDia } from "@/lib/conversa";
import { whatsappMode } from "@/lib/whatsapp";

export async function GET() {
  try {
    return NextResponse.json({ ...(await usoDoDia()), modo: whatsappMode() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
