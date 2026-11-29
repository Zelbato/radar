// Ajuste aqui seus dados. Numa próxima parte isso vira a tela de Configurações.
export const PORTFOLIO_URL = "https://araujo-studio.vercel.app/";
export const PRECO_MINIMO = "R$ 259";

/** Quantas primeiras mensagens (abordagens) podem sair por dia. Número novo: comece baixo. */
export const LIMITE_DIARIO = Number(process.env.WHATSAPP_LIMITE_DIARIO ?? 20);

/** Primeira mensagem sugerida ao abrir o WhatsApp manualmente pelo quadro. */
export function primeiraMensagem(nome: string, nicho: string) {
  return (
    `Oi, tudo bem? Encontrei a ${nome} no Google e vi que vocês ainda não têm um site próprio. ` +
    `Eu crio sites e sistemas de pedidos para ${nicho.toLowerCase()}, a partir de ${PRECO_MINIMO}. ` +
    `Posso te mostrar alguns trabalhos? ${PORTFOLIO_URL}`
  );
}

/**
 * Texto do modelo de mensagem que você cadastra na Meta (categoria Marketing, idioma pt_BR).
 * {{1}} = nome do negócio. Se mudar o texto lá na Meta, mude aqui também,
 * para o histórico do painel mostrar o que o cliente recebeu.
 */
export function textoDoModelo(nome: string) {
  return (
    `Olá! Tudo bem? Encontrei a ${nome} no Google e vi que vocês ainda não têm um site próprio. ` +
    `Eu crio sites e sistemas de pedidos para negócios locais, a partir de ${PRECO_MINIMO}. ` +
    `Posso te mostrar alguns trabalhos?\n\nSe não quiser receber mensagens, responda SAIR.`
  );
}

export const MENSAGEM_OPT_OUT =
  "Tudo bem, não vou mais te enviar mensagens. Obrigado pela atenção e boas vendas!";

/** Respostas que contam como "não quero mais receber". */
export const OPT_OUT_REGEX =
  /^\s*(sair|parar|pare|stop|cancelar|remover|descadastrar|n[ãa]o\s+(tenho|temos)\s+interesse|n[ãa]o\s+quero(\s+mais)?(\s+receber)?)\s*[,.!]*\s*(obrigad[oa])?\s*[.!]*\s*$/i;
