import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { gravarGuardado, lerGuardado } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Buscas salvas da tela Buscar clientes: tipo de negócio, lugar, distância, filtros e ordem.
 * Ficam no banco (ou em data/buscas_salvas.json), então aparecem em qualquer aparelho.
 */

const ID = "buscas_salvas";
const MAX = 20;

export interface BuscaSalva {
  id: string;
  nome: string;
  busca: { niches: string[]; city: string; bairro: string; raio: number };
  filtros: Record<string, unknown>;
  ordem: string;
  criada_em: string;
}

export async function GET() {
  try {
    return NextResponse.json({ buscas: await lerGuardado<BuscaSalva[]>(ID, []) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Partial<BuscaSalva> | null;
  const nome = typeof b?.nome === "string" ? b.nome.trim().slice(0, 50) : "";
  const busca = b?.busca;
  if (!nome) return NextResponse.json({ error: "Dê um nome para a busca." }, { status: 400 });
  if (!busca || !Array.isArray(busca.niches) || !busca.niches.length || typeof busca.city !== "string" || !busca.city.trim()) {
    return NextResponse.json({ error: "Faça uma busca antes de salvar." }, { status: 400 });
  }
  try {
    const atuais = await lerGuardado<BuscaSalva[]>(ID, []);
    const nova: BuscaSalva = {
      id: randomUUID(),
      nome,
      busca: {
        niches: busca.niches.filter((n) => typeof n === "string").slice(0, 4),
        city: busca.city.slice(0, 120),
        bairro: typeof busca.bairro === "string" ? busca.bairro.slice(0, 120) : "",
        raio: [5, 10, 25, 50].includes(Number(busca.raio)) ? Number(busca.raio) : 0,
      },
      filtros: b?.filtros && typeof b.filtros === "object" ? b.filtros : {},
      ordem: typeof b?.ordem === "string" ? b.ordem : "melhores",
      criada_em: new Date().toISOString(),
    };
    // Mesmo nome: substitui a antiga.
    const lista = [nova, ...atuais.filter((x) => x.nome.toLowerCase() !== nome.toLowerCase())].slice(0, MAX);
    await gravarGuardado(ID, lista);
    return NextResponse.json({ buscas: lista });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Faltou a busca." }, { status: 400 });
  try {
    const lista = (await lerGuardado<BuscaSalva[]>(ID, [])).filter((x) => x.id !== id);
    await gravarGuardado(ID, lista);
    return NextResponse.json({ buscas: lista });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
