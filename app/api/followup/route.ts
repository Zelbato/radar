import { NextResponse } from "next/server";
import { statusFollowup } from "@/lib/followup";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await statusFollowup());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
