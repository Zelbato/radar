import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { sugerirAbordagem, type Empresa } from "@/lib/abordagem";
import { getConfig } from "@/lib/settings";
import type { SiteStatus } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SITES: SiteStatus[] = ["sem_site", "so_rede_social", "tem_site"];
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Sugestão de abordagem para a ficha da empresa (busca). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !texto(b.name, 200)) return NextResponse.json({ error: "Empresa inválida." }, { status: 400 });
  const empresa: Empresa = {
    name: texto(b.name, 200)!,
    niche: texto(b.niche, 60) ?? "",
    city: texto(b.city, 120) ?? "",
    address: texto(b.address, 300),
    phone: texto(b.phone, 40),
    is_mobile: b.is_mobile === true,
    website: texto(b.website, 300),
    site_status: SITES.includes(b.site_status as SiteStatus) ? (b.site_status as SiteStatus) : "sem_site",
    rating: numero(b.rating),
    reviews: numero(b.reviews),
  };
  try {
    return NextResponse.json(await sugerirAbordagem(empresa, await getConfig()));
  } catch (e) {
    const msg =
      e instanceof Anthropic.AuthenticationError
        ? "A chave ANTHROPIC_API_KEY é inválida."
        : e instanceof Anthropic.RateLimitError
          ? "Limite de uso da IA atingido. Tente daqui a pouco."
          : (e as Error).message;
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
