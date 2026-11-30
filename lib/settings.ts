import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { CONFIG_PADRAO, LIMITE_MAXIMO, RESPOSTA_PRECOS, RESPOSTA_PRECOS_ANTIGA, type Config, type RespostaRapida } from "./config";
import { parseBrazilPhone } from "./phone";
import { PESOS_PADRAO, type PesosNota } from "./potencial";
import type { Aviso } from "./types";

/**
 * Guarda as configurações numa linha da tabela `settings` do Supabase,
 * ou em data/settings.json quando o Supabase não está configurado.
 */

const ARQUIVO = path.join(process.cwd(), "data", "settings.json");
const ID = "painel";

function supabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

/** Padrão do código + o limite do .env (se tiver) + o que você salvou na tela. */
export async function getConfig(): Promise<Config> {
  const base: Config = {
    ...CONFIG_PADRAO,
    limite_diario: Number(process.env.WHATSAPP_LIMITE_DIARIO) || CONFIG_PADRAO.limite_diario,
  };
  let salvo: Partial<Config> = {};
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("settings").select("data").eq("id", ID).maybeSingle();
    // Tabela ainda não criada: segue com o padrão em vez de quebrar o painel.
    if (!error && data) salvo = data.data as Partial<Config>;
  } else {
    try {
      salvo = JSON.parse(await fs.readFile(ARQUIVO, "utf8"));
    } catch {
      // ainda não salvou nada
    }
  }
  const config: Config = { ...base, ...salvo, pesos_nota: { ...PESOS_PADRAO, ...(salvo.pesos_nota ?? {}) } };
  if (!salvo.planos) migrarParaPlanos(config);
  return comPrecosDosPlanos(config);
}

/** Menor e maior preço de pagar inteiro saem dos planos. */
function comPrecosDosPlanos(c: Config): Config {
  const inteiros = c.planos.map((p) => p.inteiro).filter((v) => v > 0);
  if (inteiros.length) {
    c.preco_minimo = Math.min(...inteiros);
    c.preco_maximo = Math.max(...inteiros);
  }
  return c;
}

/**
 * Configuração salva antes dos planos: as mensagens diziam "a partir de {preco_minimo}" (R$ 259).
 * Agora o preço mais baixo é a mensalidade, então troca para {mensal_minimo}.
 */
function migrarParaPlanos(c: Config) {
  const troca = (t: string) => t.replaceAll("a partir de {preco_minimo}", "a partir de {mensal_minimo}");
  c.mensagem_manual = troca(c.mensagem_manual);
  c.texto_modelo = troca(c.texto_modelo);
  c.respostas_rapidas = c.respostas_rapidas.map((r) =>
    r.texto === RESPOSTA_PRECOS_ANTIGA ? { ...r, texto: RESPOSTA_PRECOS } : r,
  );
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const numero = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);

/** Confere o que veio da tela. Devolve a mensagem de erro, ou a configuração pronta para salvar. */
export function validar(entrada: Record<string, unknown>): { erro: string } | { config: Config } {
  const c = { ...CONFIG_PADRAO };

  c.seu_nome = texto(entrada.seu_nome, 80) ?? "";
  c.portfolio_url = texto(entrada.portfolio_url, 300) ?? "";
  if (c.portfolio_url && !/^https?:\/\/\S+\.\S+/.test(c.portfolio_url)) {
    return { erro: "O link do portfólio precisa começar com https://" };
  }

  const planos = Array.isArray(entrada.planos) ? (entrada.planos as Record<string, unknown>[]) : [];
  if (!planos.length) return { erro: "Cadastre pelo menos um plano." };
  if (planos.length > 6) return { erro: "No máximo 6 planos." };
  c.planos = [];
  for (const [i, p] of planos.entries()) {
    const nome = texto(p?.nome, 60);
    if (!nome) return { erro: `Dê um nome ao plano ${i + 1}.` };
    const valores = { entrada: numero(p.entrada), mensal: numero(p.mensal), inteiro: numero(p.inteiro), manutencao: numero(p.manutencao) };
    if (Object.values(valores).some((v) => !Number.isFinite(v) || v < 0 || v > 100_000)) {
      return { erro: `Confira os valores do plano "${nome}".` };
    }
    if (!valores.mensal || !valores.inteiro) return { erro: `O plano "${nome}" precisa de mensalidade e de preço para pagar inteiro.` };
    c.planos.push({
      id: texto(p.id, 40) || `plano-${i + 1}`,
      nome,
      descricao: texto(p.descricao, 300) ?? "",
      ...valores,
    });
  }
  c.fidelidade_meses = Math.round(numero(entrada.fidelidade_meses));
  if (!(c.fidelidade_meses >= 0 && c.fidelidade_meses <= 36)) return { erro: "Fidelidade: entre 0 e 36 meses." };
  c.alteracao_avulsa = numero(entrada.alteracao_avulsa);
  if (!(c.alteracao_avulsa >= 0 && c.alteracao_avulsa <= 10_000)) return { erro: "Preço da alteração avulsa inválido." };
  c.preco_secao_nova = numero(entrada.preco_secao_nova);
  if (!(c.preco_secao_nova >= 0 && c.preco_secao_nova <= 100_000)) return { erro: "Preço da seção nova inválido." };
  c.redesenho_percentual = Math.round(numero(entrada.redesenho_percentual));
  if (!(c.redesenho_percentual >= 0 && c.redesenho_percentual <= 200)) return { erro: "Redesenho: entre 0% e 200% do valor do plano." };
  comPrecosDosPlanos(c);

  c.limite_diario = Math.round(numero(entrada.limite_diario));
  if (!Number.isFinite(c.limite_diario) || c.limite_diario < 1 || c.limite_diario > LIMITE_MAXIMO) {
    return { erro: `O limite por dia precisa ficar entre 1 e ${LIMITE_MAXIMO}.` };
  }

  for (const campo of ["mensagem_manual", "texto_modelo", "mensagem_opt_out"] as const) {
    const v = texto(entrada[campo], 1000);
    if (!v) return { erro: "Nenhuma mensagem pode ficar vazia." };
    c[campo] = v;
  }

  if (!Array.isArray(entrada.respostas_rapidas)) return { erro: "Respostas rápidas inválidas." };
  const respostas: RespostaRapida[] = [];
  for (const r of entrada.respostas_rapidas.slice(0, 8) as Record<string, unknown>[]) {
    const label = texto(r?.label, 30);
    const t = texto(r?.texto, 1000);
    if (!label && !t) continue; // linha em branco: ignora
    if (!label || !t) return { erro: "Cada resposta rápida precisa de um nome e de um texto." };
    respostas.push({ label, texto: t });
  }
  c.respostas_rapidas = respostas;

  c.agente_ativo = entrada.agente_ativo !== false;
  c.agente_instrucoes = texto(entrada.agente_instrucoes, 4000) ?? "";

  c.agendamento_ativo = entrada.agendamento_ativo === true;
  c.aquecimento = entrada.aquecimento !== false;
  const dias = Array.isArray(entrada.agenda_dias) ? entrada.agenda_dias : [];
  c.agenda_dias = [...new Set(dias.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  if (c.agendamento_ativo && !c.agenda_dias.length) return { erro: "Escolha pelo menos um dia da semana." };
  const hora = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
  const ini = hora(entrada.agenda_inicio);
  const fim = hora(entrada.agenda_fim);
  if (!ini || !fim) return { erro: "Horário inválido. Use o formato 09:00." };
  if (fim <= ini) return { erro: "O horário de fim precisa ser depois do início." };
  c.agenda_inicio = ini;
  c.agenda_fim = fim;
  c.intervalo_min = Math.round(numero(entrada.intervalo_min));
  c.intervalo_max = Math.round(numero(entrada.intervalo_max));
  if (!(c.intervalo_min >= 1 && c.intervalo_max >= c.intervalo_min && c.intervalo_max <= 240)) {
    return { erro: "Intervalo inválido: o mínimo precisa ser pelo menos 1 e o máximo até 240 minutos." };
  }

  const pesos = (entrada.pesos_nota ?? {}) as Record<string, unknown>;
  c.pesos_nota = { ...PESOS_PADRAO };
  for (const k of Object.keys(PESOS_PADRAO) as (keyof PesosNota)[]) {
    const v = Math.round(numero(pesos[k]));
    if (!Number.isFinite(v) || v < 0 || v > 100) return { erro: "Os pesos da nota precisam ficar entre 0 e 100." };
    c.pesos_nota[k] = v;
  }

  c.followup_ativo = entrada.followup_ativo === true;
  c.followup_dias = Math.round(numero(entrada.followup_dias));
  if (!(c.followup_dias >= 1 && c.followup_dias <= 30)) return { erro: "Dias do follow-up: entre 1 e 30." };
  c.followup_max = Math.round(numero(entrada.followup_max));
  if (!(c.followup_max >= 1 && c.followup_max <= 3)) return { erro: "Follow-ups por cliente: entre 1 e 3." };
  c.cutucao_ativo = entrada.cutucao_ativo !== false;
  c.google_limite_mes = Math.round(numero(entrada.google_limite_mes));
  if (!(c.google_limite_mes >= 10 && c.google_limite_mes <= 20000)) {
    return { erro: "Limite de buscas no Google: entre 10 e 20.000 por mês." };
  }
  for (const campo of ["followup_texto", "cutucao_texto"] as const) {
    const v = texto(entrada[campo], 1000);
    if (!v) return { erro: "As mensagens de follow-up não podem ficar vazias." };
    c[campo] = v;
  }

  c.aviso_ativo = entrada.aviso_ativo !== false;
  const numeroDono = texto(entrada.aviso_whatsapp, 30) ?? "";
  if (numeroDono) {
    const w = parseBrazilPhone(numeroDono).whatsapp;
    if (!w || w.length < 12 || w.length > 13) {
      return { erro: "Seu WhatsApp para avisos parece incompleto. Coloque com DDD, ex: (11) 98765-4321." };
    }
    c.aviso_whatsapp = w;
  } else {
    c.aviso_whatsapp = "";
  }

  return { config: c };
}

// ---------- estado do agendamento (quando sai a próxima abordagem) ----------

const ARQUIVO_AGENDA = path.join(process.cwd(), "data", "agenda.json");
const ID_AGENDA = "agenda";

export interface EstadoAgenda {
  proximo_envio: string | null;
}

export async function getEstadoAgenda(): Promise<EstadoAgenda> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("settings").select("data").eq("id", ID_AGENDA).maybeSingle();
    return !error && data ? (data.data as EstadoAgenda) : { proximo_envio: null };
  }
  try {
    return JSON.parse(await fs.readFile(ARQUIVO_AGENDA, "utf8"));
  } catch {
    return { proximo_envio: null };
  }
}

export async function saveEstadoAgenda(estado: EstadoAgenda): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db.from("settings").upsert({ id: ID_AGENDA, data: estado, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return;
  }
  await fs.mkdir(path.dirname(ARQUIVO_AGENDA), { recursive: true });
  await fs.writeFile(ARQUIVO_AGENDA, JSON.stringify(estado));
}

export async function saveConfig(config: Config): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db
      .from("settings")
      .upsert({ id: ID, data: config, updated_at: new Date().toISOString() });
    if (error) {
      throw new Error(
        error.code === "42P01" || /settings/.test(error.message)
          ? "Falta criar a tabela de configurações. Rode de novo o supabase/schema.sql no Supabase."
          : error.message,
      );
    }
    return;
  }
  await fs.mkdir(path.dirname(ARQUIVO), { recursive: true });
  await fs.writeFile(ARQUIVO, JSON.stringify(config, null, 2));
}

// ---------- avisos para você (cliente quer fechar) ----------

const ARQUIVO_AVISOS = path.join(process.cwd(), "data", "avisos.json");
const ID_AVISOS = "avisos";

export interface EstadoAvisos {
  /** Os últimos avisos, do mais novo para o mais velho. */
  avisos: Aviso[];
  /**
   * Última vez que você mandou mensagem do seu celular para o número do Radar.
   * A Meta só deixa mandar texto livre até 24h depois disso.
   */
  dono_ultima_msg: string | null;
}

const AVISOS_VAZIO: EstadoAvisos = { avisos: [], dono_ultima_msg: null };

export async function getEstadoAvisos(): Promise<EstadoAvisos> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("settings").select("data").eq("id", ID_AVISOS).maybeSingle();
    return !error && data ? { ...AVISOS_VAZIO, ...(data.data as EstadoAvisos) } : AVISOS_VAZIO;
  }
  try {
    return { ...AVISOS_VAZIO, ...JSON.parse(await fs.readFile(ARQUIVO_AVISOS, "utf8")) };
  } catch {
    return AVISOS_VAZIO;
  }
}

export async function saveEstadoAvisos(estado: EstadoAvisos): Promise<void> {
  const limpo = { ...estado, avisos: estado.avisos.slice(0, 30) };
  const db = supabase();
  if (db) {
    const { error } = await db.from("settings").upsert({ id: ID_AVISOS, data: limpo, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return;
  }
  await fs.mkdir(path.dirname(ARQUIVO_AVISOS), { recursive: true });
  await fs.writeFile(ARQUIVO_AVISOS, JSON.stringify(limpo, null, 2));
}

// ---------- guardados genéricos (uma linha da tabela settings, ou um arquivo em data/) ----------

export async function lerGuardado<T>(id: string, padrao: T): Promise<T> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("settings").select("data").eq("id", id).maybeSingle();
    return !error && data ? (data.data as T) : padrao;
  }
  try {
    return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", `${id}.json`), "utf8")) as T;
  } catch {
    return padrao;
  }
}

export async function gravarGuardado<T>(id: string, valor: T): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db.from("settings").upsert({ id, data: valor, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return;
  }
  const arquivo = path.join(process.cwd(), "data", `${id}.json`);
  await fs.mkdir(path.dirname(arquivo), { recursive: true });
  await fs.writeFile(arquivo, JSON.stringify(valor, null, 2));
}
