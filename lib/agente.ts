import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { precoRedesenho, preencher, reais, type Config } from "./config";
import { getConfig } from "./settings";
import { addMessage, getLead, listMessages, updateLead } from "./store";
import { sendText, whatsappMode } from "./whatsapp";
import type { Lead, LeadStatus, Message } from "./types";
import { avisarDono } from "./aviso";

/**
 * Agente de IA que responde os clientes no WhatsApp.
 *
 * Com ANTHROPIC_API_KEY, usa o Claude. Sem a chave, roda no modo demonstração:
 * responde com as suas respostas rápidas quando reconhece a pergunta, só para você ver o fluxo.
 */

const MODELO = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

/** Espera o cliente terminar de digitar antes de responder (ele pode mandar várias mensagens seguidas). */
const ESPERA_MS = whatsappMode() === "simulador" ? 2500 : 8000;

export function modoAgente(): "claude" | "demonstracao" {
  return process.env.ANTHROPIC_API_KEY ? "claude" : "demonstracao";
}

/** Etapas em que o agente conversa. Fechado e descartado ele deixa quieto. */
const ETAPAS_ATIVAS: LeadStatus[] = ["novo", "abordado", "respondeu", "interessado"];

function podeResponder(lead: Lead, config: Config) {
  return (
    config.agente_ativo &&
    !lead.agente_pausado &&
    !lead.opted_out &&
    !!lead.whatsapp &&
    ETAPAS_ATIVAS.includes(lead.status)
  );
}

const Decisao = z.object({
  acao: z
    .enum(["responder", "passar_para_voce", "nao_responder"])
    .describe(
      "responder: você continua a conversa. passar_para_voce: o cliente quer fechar, pediu algo que só o dono resolve ou a conversa saiu do seu alcance. nao_responder: a última mensagem não pede resposta (ex.: 'ok', 'obrigado' no fim da conversa).",
    ),
  mensagens: z
    .array(z.string())
    .describe("De 1 a 3 mensagens curtas de WhatsApp, na ordem de envio. Vazio quando acao for nao_responder."),
  etapa: z
    .enum(["manter", "respondeu", "interessado", "descartado"])
    .describe(
      "interessado: perguntou de preço/prazo com intenção, pediu orçamento ou quer fechar. descartado: disse claramente que não tem interesse. Senão, manter.",
    ),
  resumo: z
    .string()
    .describe(
      "Uma ou duas frases para o dono: o que o cliente quer, valores e prazos combinados. Obrigatório quando acao for passar_para_voce.",
    ),
});
type Decisao = z.infer<typeof Decisao>;

/** A tabela de planos explicada para a IA, com a regra de oferecer a assinatura primeiro. */
export function planosParaIA(config: Config, dono: string): string {
  const linhas = config.planos.map(
    (p) =>
      `- ${p.nome}${p.descricao ? ` (${p.descricao})` : ""}:\n` +
      `  Assinatura: ${reais(p.entrada)} de entrada + ${reais(p.mensal)} por mês.\n` +
      `  Pagar inteiro: ${reais(p.inteiro)}` +
      (p.manutencao ? `, com manutenção opcional de ${reais(p.manutencao)} por mês.` : "."),
  );
  const fidelidade = config.fidelidade_meses ? `fidelidade mínima de ${config.fidelidade_meses} meses` : "sem fidelidade";
  return `Produtos e preços (são os únicos valores que você pode passar):
${linhas.join("\n")}

Formas de pagamento:
- Assinatura (apresente sempre primeiro, é a opção principal): o cliente paga pouco para começar e não se preocupa com nada. Hospedagem, domínio e alterações simples ilimitadas estão inclusos. ${fidelidade[0].toUpperCase() + fidelidade.slice(1)}. O site/sistema fica no ar enquanto a assinatura estiver ativa.
- Pagar inteiro (alternativa para quem quer ser dono): paga uma vez e fica com o site/sistema. A manutenção mensal é opcional e inclui hospedagem, domínio e alterações simples ilimitadas. Sem ela, o cliente cuida da hospedagem e do domínio${config.alteracao_avulsa ? `, e cada alteração simples custa ${reais(config.alteracao_avulsa)}` : ""}.
- Alteração simples = trocar textos, fotos, preços, itens do cardápio, horários ou contatos.
- Cobrado à parte de todos (assinatura ou não): adicionar uma seção ou página nova${config.preco_secao_nova ? ` (${reais(config.preco_secao_nova)} cada)` : ""} e redesenhar o layout${config.redesenho_percentual ? ` (${config.planos.map((p) => `${p.nome}: ${reais(precoRedesenho(p, config))}`).join("; ")})` : ""}. Redesenho é refazer o visual inteiro, por isso custa mais.
- Se o cliente comparar o sistema com aplicativos prontos, explique que o seu é feito sob medida, com a marca e o jeito de trabalhar dele, e integrado ao WhatsApp.
- Condições de cancelamento, parcelamento e contrato: diga que ${dono} explica na hora de fechar.`;
}

function promptDoSistema(config: Config): string {
  const dono = config.seu_nome || "o dono";
  return `Você é o assistente de vendas de ${dono}, que cria sites, landing pages e sistemas de pedidos e de agendamento para pequenos negócios locais (restaurantes, lanchonetes, barbearias, salões, clínicas, lojas e outros serviços). Você conversa pelo WhatsApp com donos de negócio que receberam uma primeira mensagem nossa.

Seu objetivo: tirar dúvidas, explicar como funciona, mostrar o portfólio e passar os preços, até o cliente demonstrar que quer fechar. Nessa hora você passa a conversa para ${dono}, que acerta os detalhes e fecha.

Informações que você pode usar:
- Portfólio: ${config.portfolio_url || "(não informado: não mande link)"}

${planosParaIA(config, dono)}
${config.agente_instrucoes ? `\nSobre como ${dono} trabalha:\n${config.agente_instrucoes}\n` : ""}
Como escrever:
- Português do Brasil, tom simpático e direto, como uma pessoa no WhatsApp. Frases curtas, sem textão, sem markdown, no máximo um emoji quando fizer sentido.
- Uma pergunta por vez. Entenda o negócio do cliente antes de empurrar preço.
- Use só as informações acima. Não invente prazos, descontos, formas de pagamento ou funcionalidades. Se não souber, diga que vai confirmar com ${dono}.
- Nunca dê desconto nem invente outro valor: use só os preços da tabela. Projeto fora da tabela ou personalizado, o valor final fica com ${dono}.
- Se perguntarem se você é um robô ou uma pessoa, diga com sinceridade que é o assistente virtual de ${dono}.

Quando passar para ${dono} (acao = passar_para_voce):
- O cliente quer fechar, pediu orçamento exato, quer marcar uma conversa ou ligação, mandou áudio/foto que você não entende, reclamou, ou pediu algo fora do que está acima.
- Nesse caso mande uma mensagem curta avisando que ${dono} vai continuar o atendimento em breve, e escreva o resumo.

Se o cliente disser que não tem interesse, agradeça com educação em uma mensagem e marque etapa = descartado.`;
}

function transcricao(lead: Lead, mensagens: Message[]): string {
  const linhas = mensagens.map((m) => `${m.direction === "in" ? "Cliente" : m.ia ? "Você (assistente)" : "Dono"}: ${m.body}`);
  return `Negócio: ${lead.name} (${lead.niche}, ${lead.city})${lead.notes ? `\nAnotações do dono: ${lead.notes}` : ""}

Conversa até agora (a mais recente por último):
${linhas.join("\n")}

Decida o próximo passo e escreva a resposta para o cliente.`;
}

let client: Anthropic | null = null;

async function decidirComClaude(lead: Lead, mensagens: Message[], config: Config): Promise<Decisao | null> {
  client ??= new Anthropic();
  const resposta = await client.beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    // Conversa de WhatsApp não precisa de raciocínio longo: esforço baixo responde mais rápido e gasta menos.
    output_config: { effort: "low", format: betaZodOutputFormat(Decisao) },
    // Se o modelo recusar por engano, a API tenta de novo com outro modelo na mesma chamada.
    ...(MODELO === "claude-opus-5-5" ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: promptDoSistema(config),
    messages: [{ role: "user", content: transcricao(lead, mensagens) }],
  });
  if (resposta.stop_reason === "refusal" || resposta.stop_reason === "max_tokens") return null;
  return resposta.parsed_output ?? null;
}

/** Modo demonstração: reconhece algumas perguntas e responde com as suas respostas rápidas. */
function decidirDemonstracao(lead: Lead, mensagens: Message[], config: Config): Decisao {
  const ultima = mensagens.filter((m) => m.direction === "in").at(-1)?.body.toLowerCase() ?? "";
  const rapida = (palavra: RegExp) => config.respostas_rapidas.find((r) => palavra.test(r.label.toLowerCase()));
  const texto = (t: string) => preencher(t, config, lead);
  const dono = config.seu_nome || "o responsável";

  if (/\b(fechar|fechado|bora|vamos|quero fazer|pode fazer|contratar|topo|manda o pix|como pago)\b/.test(ultima)) {
    return {
      acao: "passar_para_voce",
      mensagens: [`Que ótimo! Vou chamar ${dono} para acertar os detalhes com você. Já já ele te responde por aqui 😊`],
      etapa: "interessado",
      resumo: `Cliente disse: "${ultima.slice(0, 120)}". Parece pronto para fechar.`,
    };
  }
  if (/(n[aã]o tenho interesse|n[aã]o preciso|sem interesse|j[aá] tenho site)/.test(ultima)) {
    return {
      acao: "responder",
      mensagens: ["Tudo bem, obrigado pela atenção! Se mudar de ideia, é só chamar. Boas vendas!"],
      etapa: "descartado",
      resumo: "",
    };
  }
  if (/(pre[çc]o|valor|quanto|custa|or[çc]amento)/.test(ultima)) {
    const r = rapida(/pre[çc]o/);
    return {
      acao: "responder",
      mensagens: [texto(r?.texto ?? "Tenho duas formas de trabalhar:\n\n{planos}")],
      etapa: "interessado",
      resumo: "",
    };
  }
  if (/(portf|trabalho|exemplo|modelo|ver)/.test(ultima)) {
    const r = rapida(/portf/);
    return {
      acao: "responder",
      mensagens: [texto(r?.texto ?? "Claro! Aqui estão alguns trabalhos: {portfolio}")],
      etapa: "manter",
      resumo: "",
    };
  }
  if (/^(ok|blz|beleza|obrigad[oa]|valeu|show|👍)[.! ]*$/.test(ultima.trim())) {
    return { acao: "nao_responder", mensagens: [], etapa: "manter", resumo: "" };
  }
  const r = rapida(/funciona/);
  return {
    acao: "responder",
    mensagens: [
      texto(r?.texto ?? "Funciona assim: a gente conversa sobre o que você precisa, eu monto uma prévia e coloco no ar."),
      "Quer que eu te mostre alguns trabalhos que já fiz?",
    ],
    etapa: "respondeu",
    resumo: "",
  };
}

const rodando = new Set<string>();
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Chamado depois que uma mensagem do cliente chega. Espera alguns segundos (o cliente pode mandar
 * mais de uma mensagem seguida), confere se ainda é a vez dele e responde.
 */
export async function agenteResponder(leadId: string, mensagemId: string): Promise<void> {
  await esperar(ESPERA_MS);
  // Outra resposta desta conversa ainda está saindo: espera ela terminar (até 1 minuto).
  for (let i = 0; rodando.has(leadId) && i < 60; i++) await esperar(1000);
  if (rodando.has(leadId)) return;
  rodando.add(leadId);
  try {
    const [lead, config, mensagens] = await Promise.all([getLead(leadId), getConfig(), listMessages(leadId)]);
    if (!lead || !podeResponder(lead, config)) return;
    // Chegou outra mensagem depois desta: a chamada da mensagem mais nova é que responde.
    const ultima = mensagens.at(-1);
    if (!ultima || ultima.direction !== "in" || ultima.id !== mensagemId) return;

    let decisao: Decisao | null;
    try {
      decisao =
        modoAgente() === "claude"
          ? await decidirComClaude(lead, mensagens.slice(-40), config)
          : decidirDemonstracao(lead, mensagens, config);
    } catch (e) {
      const motivo =
        e instanceof Anthropic.AuthenticationError
          ? "a chave ANTHROPIC_API_KEY é inválida"
          : e instanceof Anthropic.RateLimitError
            ? "limite de uso da API atingido"
            : (e as Error).message;
      await updateLead(lead.id, { agente_resumo: `A IA não conseguiu responder (${motivo}). Responda você.` });
      return;
    }

    if (!decisao) {
      await updateLead(lead.id, {
        agente_pausado: true,
        agente_resumo: "A IA preferiu não responder esta mensagem. Dê uma olhada e responda você.",
      });
      return;
    }

    // Você pode ter respondido enquanto a IA pensava: aí ela não fala por cima.
    const agora = await listMessages(leadId);
    if (agora.at(-1)?.id !== mensagemId) return;

    const textos = decisao.acao === "nao_responder" ? [] : decisao.mensagens.map((t) => t.trim()).filter(Boolean).slice(0, 3);
    let enviada: Message | null = null;
    for (const body of textos) {
      const { waMessageId } = await sendText(lead.whatsapp!, body);
      enviada = await addMessage({
        lead_id: lead.id,
        direction: "out",
        kind: "text",
        body,
        wa_message_id: waMessageId,
        status: whatsappMode() === "simulador" ? "delivered" : "sent",
        ia: true,
      });
      if (textos.length > 1) await esperar(1200); // parece mais natural do que tudo de uma vez
    }

    const passou = decisao.acao === "passar_para_voce";
    const etapa: LeadStatus | null =
      passou ? "interessado" : decisao.etapa === "manter" ? null : decisao.etapa;
    await updateLead(lead.id, {
      ...(etapa && etapa !== lead.status ? { status: etapa } : {}),
      ...(enviada ? { last_message_at: enviada.created_at } : {}),
      ...(passou
        ? { agente_pausado: true, agente_resumo: decisao.resumo || "O cliente quer falar com você." }
        : { agente_resumo: null }),
      // Respondida pela IA: só continua como "não lida" se precisar de você.
      ...(passou || decisao.etapa === "descartado" ? {} : { unread: 0 }),
    });
    // Cliente quer fechar: te avisa no celular (e no painel aberto).
    if (passou) await avisarDono(lead, decisao.resumo || "O cliente quer falar com você.");
  } finally {
    rodando.delete(leadId);
  }
}
