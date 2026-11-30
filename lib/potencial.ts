import type { PlaceResult } from "./types";

/**
 * Nota do Radar (0 a 100): quanto um lugar tem cara de bom cliente para site.
 * Os pesos ficam em Configurações. É uma estimativa pelo que o Google mostra,
 * não uma chance real de fechar: ajuste os pesos conforme você for vendo quem fecha.
 */

export interface PesosNota {
  /** Pontos para quem não tem site nenhum. */
  sem_site: number;
  /** Pontos para quem só tem Instagram, iFood, link de cardápio... */
  so_rede_social: number;
  /** Pontos para telefone celular (WhatsApp provável). */
  celular: number;
  /** Pontos para telefone fixo. */
  fixo: number;
  /** Até quantos pontos pelo movimento (número de avaliações no Google, cheio a partir de 200). */
  movimento: number;
  /** Até quantos pontos pela nota no Google (cheio a partir de 4,6). */
  reputacao: number;
}

export const PESOS_PADRAO: PesosNota = {
  sem_site: 40,
  so_rede_social: 30,
  celular: 25,
  fixo: 8,
  movimento: 20,
  reputacao: 15,
};

export const CRITERIOS: { chave: keyof PesosNota; rotulo: string; ajuda: string }[] = [
  { chave: "sem_site", rotulo: "Não tem site", ajuda: "Nenhum link no Google" },
  { chave: "so_rede_social", rotulo: "Só Instagram ou iFood", ajuda: "Tem link, mas não é site próprio" },
  { chave: "celular", rotulo: "Tem celular", ajuda: "Provavelmente tem WhatsApp" },
  { chave: "fixo", rotulo: "Só telefone fixo", ajuda: "Dá para ligar, WhatsApp incerto" },
  { chave: "movimento", rotulo: "Movimento", ajuda: "Muitas avaliações = negócio com clientes e dinheiro" },
  { chave: "reputacao", rotulo: "Boa reputação", ajuda: "Nota alta no Google = dono que cuida do negócio" },
];

type Dados = Pick<PlaceResult, "site_status" | "is_mobile" | "phone" | "rating" | "reviews">;

const limitar = (v: number) => Math.max(0, Math.min(1, v));

/** Quanto cada critério deu, para mostrar a conta na ficha. */
export function detalharNota(r: Dados, pesos: PesosNota = PESOS_PADRAO) {
  const partes = {
    site: r.site_status === "sem_site" ? pesos.sem_site : r.site_status === "so_rede_social" ? pesos.so_rede_social : 0,
    telefone: r.is_mobile ? pesos.celular : r.phone ? pesos.fixo : 0,
    movimento: pesos.movimento * limitar((r.reviews ?? 0) / 200),
    reputacao: r.rating ? pesos.reputacao * limitar((r.rating - 3.6) / 1) : 0,
  };
  const maximo =
    Math.max(pesos.sem_site, pesos.so_rede_social) + Math.max(pesos.celular, pesos.fixo) + pesos.movimento + pesos.reputacao;
  const soma = partes.site + partes.telefone + partes.movimento + partes.reputacao;
  return { partes, maximo, nota: maximo ? Math.round((soma / maximo) * 100) : 0 };
}

export function notaDoLead(r: Dados, pesos?: PesosNota) {
  return detalharNota(r, pesos).nota;
}

export type Potencial = "alto" | "medio" | "baixo";

export function faixa(nota: number): Potencial {
  return nota >= 75 ? "alto" : nota >= 50 ? "medio" : "baixo";
}

export const POTENCIAL_INFO: Record<Potencial, { label: string; ajuda: string }> = {
  alto: { label: "Ótimo cliente", ajuda: "Nota 75 ou mais" },
  medio: { label: "Bom cliente", ajuda: "Nota de 50 a 74" },
  baixo: { label: "Fraco", ajuda: "Nota abaixo de 50" },
};
