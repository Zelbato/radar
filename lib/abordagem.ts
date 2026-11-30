import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { mensalMinimo, reais, type Config } from "./config";
import { oportunidades } from "./oportunidades";
import { SITE_INFO, type PlaceResult } from "./types";

/**
 * Sugestão de abordagem para um negócio achado na busca: um diagnóstico curto e a primeira
 * mensagem para você mandar do seu WhatsApp. Com ANTHROPIC_API_KEY usa o Claude; sem ela, um modelo pronto.
 */

const MODELO = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export type Empresa = Pick<
  PlaceResult,
  "name" | "address" | "phone" | "is_mobile" | "website" | "site_status" | "rating" | "reviews"
> & { niche: string; city: string };

const Sugestao = z.object({
  diagnostico: z.string().describe("Duas frases para o dono do Radar: a situação digital do negócio e o melhor ângulo de venda."),
  mensagem: z
    .string()
    .describe(
      "Primeira mensagem de WhatsApp para o dono do negócio. Curta (até 4 linhas), simpática, cita algo real do negócio, oferece uma coisa concreta e termina com uma pergunta simples. Sem markdown.",
    ),
});
export type Sugestao = z.infer<typeof Sugestao>;

function descrever(e: Empresa) {
  return [
    `Negócio: ${e.name} (${e.niche}, ${e.city})`,
    e.address && `Endereço: ${e.address}`,
    `Site: ${SITE_INFO[e.site_status].label}${e.website ? ` (${e.website})` : ""}`,
    `Telefone: ${e.phone ? (e.is_mobile ? "celular" : "fixo") : "não tem"}`,
    e.rating != null && `Google: nota ${e.rating.toFixed(1)} com ${e.reviews ?? 0} avaliações`,
  ]
    .filter(Boolean)
    .join("\n");
}

let client: Anthropic | null = null;

export async function sugerirAbordagem(e: Empresa, config: Config): Promise<Sugestao & { modo: "claude" | "demonstracao" }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ...demonstracao(e, config), modo: "demonstracao" };

  client ??= new Anthropic();
  const dono = config.seu_nome || "o dono";
  const resposta = await client.beta.messages.parse({
    model: MODELO,
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(Sugestao) },
    ...(MODELO === "claude-opus-5-5" ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: `Você ajuda ${dono}, que cria sites, cardápios digitais, landing pages e sistemas de pedidos para pequenos negócios locais, a abordar possíveis clientes pelo WhatsApp.
Preços: assinatura a partir de ${mensalMinimo(config)} ou pagamento único a partir de ${reais(config.preco_minimo)}. Portfólio: ${config.portfolio_url || "(sem link)"}.
Português do Brasil, tom de conversa, nada de textão ou linguagem de marketing. Não invente fatos sobre o negócio além dos dados recebidos. Não cite preço na primeira mensagem.`,
    messages: [
      {
        role: "user",
        content: `${descrever(e)}\n\nIdeias do que oferecer: ${oportunidades(e).join("; ")}.\n\nEscreva o diagnóstico e a primeira mensagem.`,
      },
    ],
  });
  if (resposta.stop_reason === "refusal" || !resposta.parsed_output) {
    return { ...demonstracao(e, config), modo: "demonstracao" };
  }
  return { ...resposta.parsed_output, modo: "claude" };
}

function demonstracao(e: Empresa, config: Config): Sugestao {
  const fama =
    (e.reviews ?? 0) >= 50 && (e.rating ?? 0) >= 4.3
      ? `tem ótima reputação no Google (${e.rating?.toFixed(1)} com ${e.reviews} avaliações)`
      : (e.reviews ?? 0) >= 20
        ? `já tem um bom movimento no Google (${e.reviews} avaliações)`
        : "ainda aparece pouco no Google";
  const falta =
    e.site_status === "sem_site"
      ? "não tem site próprio"
      : e.site_status === "so_rede_social"
        ? "depende só de rede social ou aplicativo"
        : "já tem site, então o caminho é mostrar algo melhor";
  const oferta = oportunidades(e)[0]?.toLowerCase() ?? "um site próprio";
  const nome = config.seu_nome ? `, aqui é ${config.seu_nome}` : "";
  return {
    diagnostico: `${e.name} ${fama} e ${falta}. O melhor ângulo é oferecer ${oferta}.`,
    mensagem:
      `Oi, tudo bem${nome}! Vi a ${e.name} no Google e ${(e.reviews ?? 0) >= 20 ? "as avaliações de vocês são ótimas" : "gostei do trabalho de vocês"}. ` +
      `Notei que vocês ${e.site_status === "tem_site" ? "têm site, mas dá para deixar ele bem mais prático no celular" : "ainda não têm um site próprio"}. ` +
      `Eu faço ${oferta} para negócios como o seu.${config.portfolio_url ? ` Alguns trabalhos: ${config.portfolio_url}` : ""}\n\nPosso te mostrar como ficaria para vocês?`,
  };
}
