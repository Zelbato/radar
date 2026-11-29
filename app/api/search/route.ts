import { NextResponse } from "next/server";
import { isDemoMode, searchPlaces } from "@/lib/places";
import { savedPlaceIds } from "@/lib/store";

export async function POST(req: Request) {
  const { niche, city } = (await req.json().catch(() => ({}))) as { niche?: string; city?: string };
  if (!niche?.trim() || !city?.trim()) {
    return NextResponse.json({ error: "Escolha o tipo de negócio e a cidade." }, { status: 400 });
  }
  try {
    const [results, saved] = await Promise.all([searchPlaces(niche.trim(), city.trim()), savedPlaceIds()]);
    return NextResponse.json({
      demo: isDemoMode(),
      results: results.map((r) => ({ ...r, saved: saved.has(r.place_id) })),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
