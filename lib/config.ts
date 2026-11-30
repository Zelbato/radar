import { PESOS_PADRAO, type PesosNota } from "./potencial";

/**
 * Configurações do painel. Os valores abaixo são o padrão: o que você salvar na tela
 * Configurações fica guardado no Supabase (ou em data/settings.json) e tem prioridade.
 * Este arquivo roda no navegador e no servidor, então não coloque segredos aqui.
 */

export interface RespostaRapida {
  label: string;
  texto: string;
}

/** Um produto que você vende, com as duas formas de pagar. */
export interface Plano {
  id: string;
  nome: string;
  /** O que entra, em uma frase. A IA usa isso para explicar ao cliente. */
  descricao: string;
  /** Assinatura: taxa de entrada, paga uma vez. */
  entrada: number;
  /** Assinatura: mensalidade, com hospedagem, domínio e alterações inclusas. */
  mensal: number;
  /** Pagar inteiro: o cliente fica dono do site/sistema. */
  inteiro: number;
  /** Plano de manutenção opcional para quem pagou inteiro. */
  manutencao: number;
}

export type FormaPagamento = "assinatura" | "inteiro" | "inteiro_manutencao";

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; label: string }[] = [
  { valor: "assinatura", label: "Assinatura" },
  { valor: "inteiro", label: "Pagou inteiro" },
  { valor: "inteiro_manutencao", label: "Inteiro + manutenção" },
];

export interface Config {
  seu_nome: string;
  portfolio_url: string;
  /** Calculados a partir dos planos (menor e maior preço de pagar inteiro). */
  preco_minimo: number;
  preco_maximo: number;
  /** Seus produtos, cada um com assinatura e pagamento inteiro. */
  planos: Plano[];
  /** Fidelidade mínima da assinatura, em meses. */
  fidelidade_meses: number;
  /**
   * Alterações simples (textos, fotos, preços, horários) são ilimitadas na assinatura e na manutenção.
   * Quem pagou inteiro e não tem manutenção paga este valor por alteração simples.
   */
  alteracao_avulsa: number;
  /** Adicionar uma seção ou página nova: cobrado à parte de todo mundo. */
  preco_secao_nova: number;
  /** Redesenhar o layout: porcentagem do valor de pagar inteiro do plano. */
  redesenho_percentual: number;
  /** Quantas primeiras mensagens (abordagens) podem sair por dia. Número novo: comece baixo. */
  limite_diario: number;
  /** Mensagem sugerida ao abrir o seu WhatsApp pelo quadro e mandar na mão. */
  mensagem_manual: string;
  /**
   * Cópia do texto do modelo cadastrado na Meta. Serve para o histórico mostrar o que o
   * cliente recebeu. Mudar aqui não muda o modelo lá na Meta.
   */
  texto_modelo: string;
  /** Resposta automática quando o cliente pede para sair. */
  mensagem_opt_out: string;
  /** Botões de resposta pronta na tela de Conversas. */
  respostas_rapidas: RespostaRapida[];
  /** O agente de IA responde os clientes sozinho. */
  agente_ativo: boolean;
  /** O que o agente precisa saber sobre como você trabalha (prazos, pagamento, o que está incluso). */
  agente_instrucoes: string;
  /** Abordagens automáticas: o painel manda as primeiras mensagens da fila sozinho. */
  agendamento_ativo: boolean;
  /** Dias da semana em que pode abordar (0 = domingo, 1 = segunda ... 6 = sábado). */
  agenda_dias: number[];
  /** Horário de Brasília, "HH:MM". */
  agenda_inicio: string;
  agenda_fim: string;
  /** Intervalo aleatório entre uma abordagem e outra, em minutos. */
  intervalo_min: number;
  intervalo_max: number;
  /** Número novo: 1ª semana até 10 por dia, 2ª semana até 20, depois o limite normal. */
  aquecimento: boolean;
  /** Te avisa quando um cliente quer fechar (a IA passou a conversa para você). */
  aviso_ativo: boolean;
  /** Seu WhatsApp pessoal, com DDD, só números (ex: 5511987654321). Vazio = só aviso no navegador. */
  aviso_whatsapp: string;
  /** Pesos da nota de 0 a 100 que aparece na busca. */
  pesos_nota: PesosNota;
  /** Follow-up: manda de novo para quem foi abordado e não respondeu. */
  followup_ativo: boolean;
  /** Quantos dias esperar sem resposta antes de cada follow-up. */
  followup_dias: number;
  /** Quantos follow-ups no máximo por cliente (1 ou 2). */
  followup_max: number;
  /** Cópia do texto do modelo de follow-up cadastrado na Meta (para o histórico e o simulador). */
  followup_texto: string;
  /** Cutucão grátis: cliente parou de responder no meio da conversa e a janela de 24h ainda está aberta. */
  cutucao_ativo: boolean;
  cutucao_texto: string;
  /** Máximo de chamadas ao Google Places por mês. Chegou nele, a busca para em vez de gerar cobrança. */
  google_limite_mes: number;
}

export const LIMITE_MAXIMO = 250;

export const PLANOS_PADRAO: Plano[] = [
  {
    id: "landing",
    nome: "Landing page",
    descricao: "Uma página com cardápio ou serviços, fotos, endereço e botão de WhatsApp.",
    entrada: 99,
    mensal: 89,
    inteiro: 999,
    manutencao: 59,
  },
  {
    id: "site",
    nome: "Site com várias páginas",
    descricao: "Várias páginas: início, cardápio ou serviços, sobre, galeria e contato.",
    entrada: 199,
    mensal: 149,
    inteiro: 1990,
    manutencao: 89,
  },
  {
    id: "sistema",
    nome: "Sistema completo",
    descricao: "Agendamento, pedidos online ou cardápio digital, com um painel para o dono do negócio.",
    entrada: 499,
    mensal: 349,
    inteiro: 4990,
    manutencao: 149,
  },
];

/** Texto antigo do botão "Passar preços" (antes dos planos): trocado sozinho pelo novo. */
export const RESPOSTA_PRECOS_ANTIGA =
  "Os valores dependem do que você precisa:\n\n• Landing page (uma página com cardápio, fotos e botão de WhatsApp): a partir de {preco_minimo}\n• Site completo ou sistema de pedidos: até {preco_maximo}\n\nO que faz mais sentido pro seu negócio?";

export const RESPOSTA_PRECOS =
  "Tenho duas formas de trabalhar:\n\n{planos}\n\nNa assinatura você não se preocupa com nada: hospedagem, domínio e alterações simples (textos, fotos, preços, horários) já estão inclusos, sem limite. O que faz mais sentido pro seu negócio?";

export const CONFIG_PADRAO: Config = {
  seu_nome: "",
  portfolio_url: "https://araujo-studio.vercel.app/",
  preco_minimo: 999,
  preco_maximo: 4990,
  planos: PLANOS_PADRAO,
  fidelidade_meses: 12,
  alteracao_avulsa: 100,
  preco_secao_nova: 149,
  redesenho_percentual: 50,
  limite_diario: 20,
  mensagem_manual:
    "Oi, tudo bem? Encontrei a {negocio} no Google e vi que vocês ainda não têm um site próprio. " +
    "Eu crio sites e sistemas de pedidos para {nicho}, a partir de {mensal_minimo}. " +
    "Posso te mostrar alguns trabalhos? {portfolio}",
  texto_modelo:
    "Olá! Tudo bem? Encontrei a {negocio} no Google e vi que vocês ainda não têm um site próprio. " +
    "Eu crio sites e sistemas de pedidos para negócios locais, a partir de {mensal_minimo}. " +
    "Posso te mostrar alguns trabalhos?\n\nSe não quiser receber mensagens, responda SAIR.",
  mensagem_opt_out: "Tudo bem, não vou mais te enviar mensagens. Obrigado pela atenção e boas vendas!",
  respostas_rapidas: [
    {
      label: "Mandar portfólio",
      texto: "Claro! Aqui estão alguns trabalhos que já fiz: {portfolio}\n\nQual deles mais combina com o que você imagina?",
    },
    {
      label: "Passar preços",
      texto:
        RESPOSTA_PRECOS,
    },
    {
      label: "Como funciona",
      texto:
        "Funciona assim: a gente conversa sobre o que você precisa, eu monto uma prévia, você aprova e eu coloco no ar. Normalmente fica pronto em poucos dias.",
    },
  ],
  agente_ativo: true,
  agente_instrucoes:
    "Como trabalho: primeiro entendo o que o cliente precisa, depois monto uma prévia, o cliente aprova e eu coloco no ar. " +
    "Normalmente fica pronto em poucos dias.\n" +
    "Landing page: uma página com cardápio ou serviços, fotos, endereço e botão de WhatsApp.\n" +
    "Site completo ou sistema de pedidos: várias páginas, cardápio online e pedidos pelo WhatsApp.",
  agendamento_ativo: false,
  agenda_dias: [1, 2, 3, 4, 5],
  agenda_inicio: "09:00",
  agenda_fim: "18:00",
  intervalo_min: 4,
  intervalo_max: 15,
  aquecimento: true,
  aviso_ativo: true,
  aviso_whatsapp: "",
  pesos_nota: PESOS_PADRAO,
  followup_ativo: false,
  followup_dias: 3,
  followup_max: 1,
  followup_texto:
    "Oi! Passando para saber se você viu minha mensagem sobre o site da {negocio}. " +
    "Se fizer sentido, te mostro alguns trabalhos rapidinho. Se não, é só responder SAIR que eu não mando mais.",
  cutucao_ativo: true,
  google_limite_mes: 900,
  cutucao_texto: "Oi! Ficou alguma dúvida? Se quiser, posso te mandar alguns exemplos parecidos com o que a {negocio} precisa 😊",
};

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Palavras entre chaves que viram os dados de verdade na hora de enviar. */
export const VARIAVEIS = [
  { chave: "{negocio}", ajuda: "Nome do negócio" },
  { chave: "{nicho}", ajuda: "Tipo de negócio, ex: pizzaria" },
  { chave: "{seu_nome}", ajuda: "Seu nome" },
  { chave: "{portfolio}", ajuda: "Link do portfólio" },
  { chave: "{mensal_minimo}", ajuda: "Menor mensalidade, ex: R$ 89 por mês" },
  { chave: "{planos}", ajuda: "Lista dos planos com os dois preços" },
  { chave: "{preco_minimo}", ajuda: "Menor preço para pagar inteiro" },
  { chave: "{preco_maximo}", ajuda: "Maior preço para pagar inteiro" },
] as const;

export const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v % 1 ? 2 : 0 });

/** Quanto custa redesenhar o layout de um plano (porcentagem do valor de pagar inteiro). */
export const precoRedesenho = (plano: Plano, config: Config) =>
  Math.round((plano.inteiro * config.redesenho_percentual) / 100);

/** "R$ 89 por mês": a menor mensalidade dos planos. */
export function mensalMinimo(config: Config) {
  const valores = config.planos.map((p) => p.mensal).filter((v) => v > 0);
  return valores.length ? `${reais(Math.min(...valores))} por mês` : reais(config.preco_minimo);
}

/** Lista dos planos para mandar no WhatsApp. */
export function textoPlanos(config: Config) {
  return config.planos
    .map(
      (p) =>
        `• ${p.nome}: ${reais(p.entrada)} de entrada + ${reais(p.mensal)} por mês (tudo incluso)\n` +
        `   ou ${reais(p.inteiro)} para pagar inteiro e ficar com ele` +
        (p.manutencao ? ` (manutenção opcional de ${reais(p.manutencao)} por mês)` : ""),
    )
    .join("\n");
}

/** Troca {negocio}, {nicho} etc. pelos valores. Variável sem valor some do texto. */
export function preencher(texto: string, config: Config, lead?: { name: string; niche: string }) {
  const valores: Record<string, string> = {
    negocio: lead?.name ?? "",
    nicho: lead?.niche.toLowerCase() ?? "",
    seu_nome: config.seu_nome,
    portfolio: config.portfolio_url,
    preco_minimo: reais(config.preco_minimo),
    preco_maximo: reais(config.preco_maximo),
    mensal_minimo: mensalMinimo(config),
    planos: textoPlanos(config),
  };
  return texto.replace(/\{(\w+)\}/g, (tudo, chave: string) => (chave in valores ? valores[chave] : tudo));
}

/** Respostas que contam como "não quero mais receber". */
export const OPT_OUT_REGEX =
  /^\s*(sair|parar|pare|stop|cancelar|remover|descadastrar|n[ãa]o\s+(tenho|temos)\s+interesse|n[ãa]o\s+quero(\s+mais)?(\s+receber)?)\s*[,.!]*\s*(obrigad[oa])?\s*[.!]*\s*$/i;
