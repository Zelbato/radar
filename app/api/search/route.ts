import { NextResponse } from "next/server";
import { LimiteGoogleError } from "@/lib/cotaGoogle";
import { centroDe, isDemoMode, searchPlaces } from "@/lib/places";
import { savedPlaceIds } from "@/lib/store";
import type { PlaceResult } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Cada tipo de negócio é uma busca no Google (até 60 lugares). Mais que 4 de uma vez fica lento e caro. */
const MAX_NICHOS = 4;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { niches?: unknown; niche?: string; city?: string; bairro?: string; raio?: unknown };
  const city = b.city?.trim() ?? "";
  const bairro = b.bairro?.trim() ?? "";
  const lista = Array.isArray(b.niches) ? b.niches : b.niche ? [b.niche] : [];
  const niches = [...new Set(lista.filter((n): n is string => typeof n === "string").map((n) => n.trim()).filter(Boolean))];
  if (!niches.length || !city) {
    return NextResponse.json({ error: "Escolha pelo menos um tipo de negócio e a cidade." }, { status: 400 });
  }
  if (niches.length > MAX_NICHOS) {
    return NextResponse.json({ error: `Escolha até ${MAX_NICHOS} tipos de negócio por busca.` }, { status: 400 });
  }
  const onde = bairro ? `${bairro}, ${city}` : city;
  const km = [5, 10, 25, 50].includes(Number(b.raio)) ? Number(b.raio) : 0;

  try {
    let raio: { centro: { latitude: number; longitude: number }; km: number } | undefined;
    if (km) {
      const centro = await centroDe(onde);
      if (!centro) return NextResponse.json({ error: `Não achei "${onde}" no mapa. Confira o nome da cidade.` }, { status: 400 });
      raio = { centro, km };
    }
    const [tentativas, saved] = await Promise.all([
      Promise.allSettled(niches.map((n) => searchPlaces(n, onde, raio))),
      savedPlaceIds(),
    ]);
    // Se o limite do mês acabou no meio, mostra o que já veio dos outros tipos de negócio.
    const falha = tentativas.find((t): t is PromiseRejectedResult => t.status === "rejected");
    const algumOk = tentativas.some((t) => t.status === "fulfilled");
    if (falha && !(algumOk && falha.reason instanceof LimiteGoogleError)) throw falha.reason;
    const porNicho = tentativas.map((t) => (t.status === "fulfilled" ? t.value : []));
    // O mesmo lugar pode aparecer em duas buscas (ex: pizzaria e restaurante): fica a primeira.
    const vistos = new Set<string>();
    const results: (PlaceResult & { niche: string; saved: boolean })[] = [];
    porNicho.forEach((lista, i) => {
      for (const r of lista) {
        if (vistos.has(r.place_id)) continue;
        vistos.add(r.place_id);
        results.push({ ...r, niche: niches[i], saved: saved.has(r.place_id) });
      }
    });
    return NextResponse.json({
      demo: isDemoMode(),
      results,
      ...(falha ? { aviso: (falha.reason as Error).message } : {}),
    });
  } catch (e) {
    if (e instanceof LimiteGoogleError) return NextResponse.json({ error: e.message, limite: true }, { status: 429 });
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
