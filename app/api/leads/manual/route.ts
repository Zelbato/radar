import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { parseBrazilPhone } from "@/lib/phone";
import { addLead, findLeadByWhatsapp } from "@/lib/store";
import type { SiteStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const SITES: SiteStatus[] = ["sem_site", "so_rede_social", "tem_site"];
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Cadastra um cliente na mão: alguém de indicação, do Instagram, que você viu na rua... */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const nome = texto(b.nome, 120);
  if (!nome) return NextResponse.json({ error: "Coloque o nome do negócio." }, { status: 400 });

  const tel = parseBrazilPhone(texto(b.whatsapp, 30));
  if (!tel.whatsapp || tel.whatsapp.length < 12 || tel.whatsapp.length > 13) {
    return NextResponse.json({ error: "WhatsApp incompleto. Coloque com DDD, ex: (11) 98765-4321." }, { status: 400 });
  }

  // Mesmo número já no quadro: avisa em vez de duplicar.
  const repetido = await findLeadByWhatsapp(tel.whatsapp);
  if (repetido) {
    return NextResponse.json(
      { error: `Esse número já está no quadro: ${repetido.name}.`, repetido: { id: repetido.id, name: repetido.name } },
      { status: 409 },
    );
  }

  const site = SITES.includes(b.site as SiteStatus) ? (b.site as SiteStatus) : "sem_site";
  const link = texto(b.link, 300);
  const origem = texto(b.origem, 40);
  const obs = texto(b.observacao, 2000);
  const notes = [origem && `Origem: ${origem}.`, obs].filter(Boolean).join("\n");

  try {
    const lead = await addLead(
      {
        place_id: `manual-${randomUUID()}`,
        name: nome,
        address: null,
        phone: texto(b.whatsapp, 30),
        whatsapp: tel.whatsapp,
        // Você mesmo disse que é WhatsApp: entra como celular (vai antes na fila automática).
        is_mobile: true,
        website: link || null,
        site_status: site,
        rating: null,
        reviews: null,
        maps_url: null,
      },
      texto(b.nicho, 60) || "Outro",
      texto(b.cidade, 80),
      { notes, na_fila_em: b.naFila === true ? new Date().toISOString() : null },
    );
    return NextResponse.json({ lead });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
