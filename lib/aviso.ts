import "server-only";
import { randomUUID } from "crypto";
import { getConfig, getEstadoAvisos, saveEstadoAvisos } from "./settings";
import type { Aviso, Lead } from "./types";
import { sendModelo, sendText, whatsappMode } from "./whatsapp";

/**
 * Aviso no seu celular quando um cliente quer fechar.
 *
 * Como a Meta funciona: texto livre só sai até 24h depois da última mensagem que ESSA pessoa
 * mandou para o número do Radar. Então o painel tenta assim:
 *   1. Texto normal (funciona se você mandou um "oi" do seu celular para o número do Radar nas últimas 24h).
 *   2. Se não deu e WHATSAPP_TEMPLATE_AVISO estiver no .env, manda esse modelo aprovado (funciona sempre).
 * Todo aviso também aparece no painel aberto (com notificação do navegador, se você permitiu).
 */

const JANELA_MS = 24 * 60 * 60 * 1000;

/** Endereço do painel na internet, para o link do aviso. Vazio enquanto roda só no seu PC. */
function urlDoPainel() {
  const url =
    process.env.PAINEL_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return url.replace(/\/+$/, "");
}

/** Seu número é igual ao que mandou mensagem? (A Meta às vezes manda celular sem o 9 extra.) */
export function ehODono(numero: string, dono: string) {
  const so = (n: string) => n.replace(/\D/g, "");
  const tira9 = (n: string) => (n.length === 13 ? n.slice(0, 4) + n.slice(5) : n);
  return !!dono && tira9(so(numero)) === tira9(so(dono));
}

/** Você mandou mensagem para o número do Radar: abre (ou renova) a janela de 24h dos avisos. */
export async function registrarMensagemDoDono() {
  const estado = await getEstadoAvisos();
  await saveEstadoAvisos({ ...estado, dono_ultima_msg: new Date().toISOString() });
}

/** Até quando o texto livre funciona para o seu número (null = janela fechada). */
export function janelaDoDono(ultima: string | null): string | null {
  if (!ultima) return null;
  const ate = new Date(ultima).getTime() + JANELA_MS;
  return ate > Date.now() ? new Date(ate).toISOString() : null;
}

function montarTexto(lead: Pick<Lead, "id" | "name" | "niche" | "city" | "whatsapp">, resumo: string) {
  const url = urlDoPainel();
  const onde = [lead.niche, lead.city].filter(Boolean).join(" · ");
  return [
    "🔥 *Cliente quer fechar!*",
    `*${lead.name}*${onde ? ` (${onde})` : ""}`,
    resumo,
    "",
    lead.whatsapp ? `Falar com o cliente: https://wa.me/${lead.whatsapp}` : null,
    url ? `Abrir no painel: ${url}/conversas?lead=${lead.id}` : null,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

async function entregar(numero: string, texto: string, variaveis: string[]) {
  const modelo = process.env.WHATSAPP_TEMPLATE_AVISO;
  try {
    await sendText(numero, texto);
    return { ok: true, detalhe: "Enviado para o seu WhatsApp." };
  } catch (e) {
    const erroTexto = (e as Error).message;
    if (!modelo) {
      return {
        ok: false,
        detalhe:
          "Não chegou no seu WhatsApp: a Meta só deixa mandar se você enviou uma mensagem para o número do Radar nas últimas 24h. " +
          `Mande um "oi" de lá ou cadastre o modelo de aviso. (${erroTexto})`,
      };
    }
    try {
      await sendModelo(numero, modelo, variaveis);
      return { ok: true, detalhe: `Enviado para o seu WhatsApp pelo modelo "${modelo}".` };
    } catch (e2) {
      return { ok: false, detalhe: `Não chegou no seu WhatsApp: ${(e2 as Error).message}` };
    }
  }
}

async function registrar(aviso: Aviso) {
  const estado = await getEstadoAvisos();
  await saveEstadoAvisos({ ...estado, avisos: [aviso, ...estado.avisos] });
  return aviso;
}

/** Chamado quando a IA passa a conversa para você. Nunca quebra: o pior caso é o aviso ficar só no painel. */
export async function avisarDono(lead: Lead, resumo: string, teste = false): Promise<Aviso | null> {
  try {
    const config = await getConfig();
    if (!config.aviso_ativo && !teste) return null;

    const base = {
      id: randomUUID(),
      lead_id: teste ? null : lead.id,
      negocio: lead.name,
      resumo,
      criado_em: new Date().toISOString(),
      ...(teste ? { teste: true } : {}),
    };

    if (!config.aviso_whatsapp) {
      return registrar({ ...base, canal: "nenhum", ok: true, detalhe: "Só no painel: você não colocou seu WhatsApp." });
    }
    if (whatsappMode() === "simulador") {
      return registrar({
        ...base,
        canal: "simulador",
        ok: true,
        detalhe: "Modo simulador: com o WhatsApp ligado, este aviso iria para o seu celular.",
      });
    }
    const r = await entregar(config.aviso_whatsapp, montarTexto(lead, resumo), [lead.name, resumo]);
    return registrar({ ...base, canal: r.ok ? "whatsapp" : "nenhum", ...r });
  } catch (e) {
    console.error("Aviso ao dono falhou:", e);
    return null;
  }
}

/** Botão "Mandar aviso de teste" das Configurações. */
export function testarAviso() {
  const exemplo = {
    id: "teste",
    name: "Pizzaria Bella Massa (teste)",
    niche: "Pizzaria",
    city: "",
    whatsapp: null,
  } as unknown as Lead;
  return avisarDono(exemplo, "Este é um aviso de teste do Radar Leads. Quando um cliente quiser fechar, chega assim.", true);
}
