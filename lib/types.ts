export type SiteStatus = "sem_site" | "so_rede_social" | "tem_site";

export const STATUSES = [
  "novo",
  "abordado",
  "respondeu",
  "interessado",
  "fechado",
  "descartado",
] as const;

export type LeadStatus = (typeof STATUSES)[number];

/** Resultado da busca no Google, antes de ir para o quadro. */
export interface PlaceResult {
  place_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  is_mobile: boolean;
  website: string | null;
  site_status: SiteStatus;
  rating: number | null;
  reviews: number | null;
  maps_url: string | null;
}

export interface Lead extends PlaceResult {
  id: string;
  niche: string;
  city: string;
  status: LeadStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export const STATUS_INFO: Record<LeadStatus, { label: string; hint: string }> = {
  novo: { label: "Novo", hint: "Achado na busca, ainda sem contato" },
  abordado: { label: "Abordado", hint: "Primeira mensagem enviada" },
  respondeu: { label: "Respondeu", hint: "O cliente respondeu" },
  interessado: { label: "Interessado", hint: "Quer saber valores ou fechar" },
  fechado: { label: "Fechado", hint: "Virou cliente" },
  descartado: { label: "Descartado", hint: "Sem interesse ou contato inválido" },
};

export const SITE_INFO: Record<SiteStatus, { label: string }> = {
  sem_site: { label: "Sem site" },
  so_rede_social: { label: "Só rede social" },
  tem_site: { label: "Tem site" },
};
