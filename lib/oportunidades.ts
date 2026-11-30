import type { PlaceResult } from "./types";

/**
 * O que dá para oferecer a cada negócio, pelo tipo dele e pelo que já tem na internet.
 * Regras simples, sem IA: aparece na hora na ficha da empresa.
 */

const COMIDA = /pizz|lanch|hamb|burg|salgad|restaur|a[çc]a[ií]|doce|confeit|padar|marmit|espet|bar\b|sorvet|pastel|esfih/i;
const AGENDA = /barb|sal[aã]o|beleza|est[eé]tic|manicure|cabel|pet|cl[ií]nic|academ|studio|tatu/i;

export function oportunidades(r: Pick<PlaceResult, "site_status" | "is_mobile"> & { niche: string; name: string }): string[] {
  const tipo = `${r.niche} ${r.name}`;
  const lista: string[] = [];
  if (COMIDA.test(tipo)) {
    lista.push("Cardápio digital com fotos", "Pedidos pelo WhatsApp (sem taxa do iFood)");
  } else if (AGENDA.test(tipo)) {
    lista.push("Agendamento online", "Página com serviços e preços");
  }
  if (r.site_status === "sem_site") lista.push("Site próprio para aparecer no Google");
  if (r.site_status === "so_rede_social") lista.push("Site próprio para não depender do Instagram/iFood");
  if (r.site_status === "tem_site") lista.push("Site novo, mais rápido e bom no celular");
  lista.push("Botão de WhatsApp e mapa de como chegar");
  return [...new Set(lista)].slice(0, 4);
}
