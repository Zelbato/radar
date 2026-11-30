import { NextResponse } from "next/server";
import { addLeads, listLeads } from "@/lib/store";
import type { PlaceResult } from "@/lib/types";

export async function GET() {
  try {
    return NextResponse.json({ leads: await listLeads() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    items?: (PlaceResult & { niche?: string })[];
    niche?: string;
    city?: string;
    naFila?: boolean;
  };
  if (!body.items?.length || !body.niche || !body.city) {
    return NextResponse.json({ error: "Nada para adicionar." }, { status: 400 });
  }
  // Mantém só os campos esperados (o cliente manda também "saved").
  const items: (PlaceResult & { niche?: string })[] = body.items.map((p) => ({
    place_id: p.place_id,
    name: p.name,
    address: p.address,
    phone: p.phone,
    whatsapp: p.whatsapp,
    is_mobile: p.is_mobile,
    website: p.website,
    site_status: p.site_status,
    rating: p.rating,
    reviews: p.reviews,
    maps_url: p.maps_url,
    niche: typeof p.niche === "string" ? p.niche.slice(0, 60) : undefined,
  }));
  try {
    const added = await addLeads(items, body.niche, body.city, { naFila: body.naFila === true });
    return NextResponse.json({ added });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
