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
  /** Distância do centro da busca, em km (só na busca por raio; não vai para o quadro). */
  distancia_km?: number | null;
  /** Posição no mapa (só na busca; não vai para o quadro). */
  lat?: number | null;
  lng?: number | null;
}

export interface Lead extends PlaceResult {
  id: string;
  niche: string;
  city: string;
  status: LeadStatus;
  notes: string;
  opted_out: boolean;
  unread: number;
  last_message_at: string | null;
  last_inbound_at: string | null;
  /** Valor do contrato em reais, preenchido quando o lead vira "Fechado". */
  deal_value: number | null;
  /** Qual plano fechou (id do plano em Configurações). */
  plano: string | null;
  /** Como pagou: assinatura, inteiro ou inteiro + manutenção. */
  pagamento: "assinatura" | "inteiro" | "inteiro_manutencao" | null;
  /** Quanto entra todo mês: mensalidade da assinatura ou da manutenção. */
  valor_mensal: number | null;
  /** Quando o card foi para "Fechado". */
  closed_at: string | null;
  /** O agente de IA parou de responder nesta conversa (você assumiu ou ele te chamou). */
  agente_pausado: boolean;
  /** Resumo que o agente deixou quando passou a conversa para você. */
  agente_resumo: string | null;
  /** Quando entrou na fila de abordagens automáticas (null = fora da fila). */
  na_fila_em: string | null;
  /** Quantos follow-ups automáticos já saíram para este lead. */
  followups: number;
  /** Quando saiu o último follow-up (ou cutucão). */
  ultimo_followup_em: string | null;
  created_at: string;
  updated_at: string;
}

/** Aviso que o painel te mandou porque um cliente quer fechar. */
export interface Aviso {
  id: string;
  lead_id: string | null;
  negocio: string;
  resumo: string;
  criado_em: string;
  /** whatsapp = chegou no seu celular; simulador = só no painel (sem WhatsApp ligado); nenhum = não saiu. */
  canal: "whatsapp" | "simulador" | "nenhum";
  ok: boolean;
  /** O que aconteceu, em português, para mostrar na tela. */
  detalhe: string;
  teste?: boolean;
}

export type MessageStatus = "sent" | "delivered" | "read" | "failed" | "received";

export interface Message {
  id: string;
  lead_id: string;
  direction: "in" | "out";
  kind: "template" | "text";
  body: string;
  wa_message_id: string | null;
  status: MessageStatus;
  error: string | null;
  /** Mensagem escrita pelo agente de IA. */
  ia?: boolean;
  /** Mensagem mandada sozinha pelo follow-up automático. */
  followup?: boolean;
  created_at: string;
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
