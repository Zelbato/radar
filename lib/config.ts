// Ajuste aqui seus dados. Na próxima parte isso vira a tela de Configurações.
export const PORTFOLIO_URL = "https://araujo-studio.vercel.app/";
export const PRECO_MINIMO = "R$ 259";

/** Primeira mensagem sugerida ao abrir o WhatsApp manualmente pelo quadro. */
export function primeiraMensagem(nome: string, nicho: string) {
  return (
    `Oi, tudo bem? Encontrei a ${nome} no Google e vi que vocês ainda não têm um site próprio. ` +
    `Eu crio sites e sistemas de pedidos para ${nicho.toLowerCase()}, a partir de ${PRECO_MINIMO}. ` +
    `Posso te mostrar alguns trabalhos? ${PORTFOLIO_URL}`
  );
}
