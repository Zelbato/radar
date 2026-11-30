import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Lead, LeadStatus, Message, MessageStatus, PlaceResult } from "./types";

/**
 * Guarda leads e mensagens no Supabase quando configurado.
 * Sem Supabase, usa data/leads.json e data/messages.json (bom para testar no seu computador;
 * não funciona na Vercel, que não deixa gravar arquivos).
 */

let client: SupabaseClient | null = null;
function supabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export function storageMode() {
  return supabase() ? "supabase" : "arquivo";
}

// ---------- arquivos locais ----------

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const MESSAGES_FILE = path.join(DATA_DIR, "messages.json");

async function readJson<T>(file: string): Promise<T[]> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T[];
  } catch {
    return [];
  }
}

async function writeJson<T>(file: string, rows: T[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(file, JSON.stringify(rows, null, 2));
}

/** Leads salvos antes da parte 2 não têm os campos novos. */
function withDefaults(l: Lead): Lead {
  return {
    ...l,
    opted_out: l.opted_out ?? false,
    unread: l.unread ?? 0,
    last_message_at: l.last_message_at ?? null,
    last_inbound_at: l.last_inbound_at ?? null,
    deal_value: l.deal_value ?? null,
    closed_at: l.closed_at ?? null,
    plano: l.plano ?? null,
    pagamento: l.pagamento ?? null,
    valor_mensal: l.valor_mensal ?? null,
    agente_pausado: l.agente_pausado ?? false,
    agente_resumo: l.agente_resumo ?? null,
    na_fila_em: l.na_fila_em ?? null,
    followups: l.followups ?? 0,
    ultimo_followup_em: l.ultimo_followup_em ?? null,
  };
}

const readLeads = async () => (await readJson<Lead>(LEADS_FILE)).map(withDefaults);

// ---------- leads ----------

export async function listLeads(): Promise<Lead[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("*").order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Lead[]).map(withDefaults);
  }
  const leads = await readLeads();
  return leads.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function getLead(id: string): Promise<Lead | null> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? withDefaults(data as Lead) : null;
  }
  return (await readLeads()).find((l) => l.id === id) ?? null;
}

export async function getLeads(ids: string[]): Promise<Lead[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("*").in("id", ids);
    if (error) throw new Error(error.message);
    return data as Lead[];
  }
  const set = new Set(ids);
  return (await readLeads()).filter((l) => set.has(l.id));
}

/**
 * Acha o lead pelo número que o WhatsApp mandou no webhook.
 * No Brasil, o WhatsApp às vezes manda celulares antigos sem o 9 extra
 * (5511 8765-4321 em vez de 5511 98765-4321), então comparamos DDD + últimos 8 dígitos.
 */
export async function findLeadByWhatsapp(waId: string): Promise<Lead | null> {
  const digits = waId.replace(/\D/g, "");
  const ddd = digits.slice(2, 4);
  const last8 = digits.slice(-8);
  const matches = (l: Lead) => {
    const d = (l.whatsapp ?? "").replace(/\D/g, "");
    return d.slice(2, 4) === ddd && d.slice(-8) === last8;
  };

  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("*").like("whatsapp", `%${last8}`);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Lead[]).find(matches) ?? null;
  }
  return (await readLeads()).find(matches) ?? null;
}

export async function savedPlaceIds(): Promise<Set<string>> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("place_id");
    if (error) throw new Error(error.message);
    return new Set((data ?? []).map((r) => r.place_id as string));
  }
  return new Set((await readLeads()).map((l) => l.place_id));
}

/** Adiciona ao quadro como "novo". Ignora quem já está salvo. Retorna quantos entraram. */
export async function addLeads(
  items: (PlaceResult & { niche?: string })[],
  niche: string,
  city: string,
  opts: { naFila?: boolean } = {},
): Promise<number> {
  const now = new Date().toISOString();
  const rows = items.map((p) => ({
    ...p,
    // Busca com vários tipos de negócio: cada resultado traz o seu.
    niche: p.niche || niche,
    city,
    status: "novo" as LeadStatus,
    notes: "",
    na_fila_em: opts.naFila && p.whatsapp ? now : null,
  }));

  const db = supabase();
  if (db) {
    const { data, error } = await db
      .from("leads")
      .upsert(rows, { onConflict: "place_id", ignoreDuplicates: true })
      .select("id");
    if (error) throw new Error(error.message);
    return data?.length ?? 0;
  }

  const leads = await readLeads();
  const existing = new Set(leads.map((l) => l.place_id));
  const fresh: Lead[] = rows
    .filter((r) => !existing.has(r.place_id))
    .map((r) => withDefaults({ ...r, id: randomUUID(), created_at: now, updated_at: now } as Lead));
  await writeJson(LEADS_FILE, [...leads, ...fresh]);
  return fresh.length;
}

/** Um cliente cadastrado na mão (indicação, Instagram...). Devolve o lead criado. */
export async function addLead(
  item: PlaceResult,
  niche: string,
  city: string,
  extra: { notes: string; na_fila_em: string | null },
): Promise<Lead> {
  const row = { ...item, niche, city, status: "novo" as LeadStatus, ...extra };
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").insert(row).select("*").single();
    if (error) throw new Error(error.message);
    return withDefaults(data as Lead);
  }
  const now = new Date().toISOString();
  const lead = withDefaults({ ...row, id: randomUUID(), created_at: now, updated_at: now } as Lead);
  await writeJson(LEADS_FILE, [...(await readLeads()), lead]);
  return lead;
}

export type LeadPatch = Partial<
  Pick<
    Lead,
        | "status"
    | "notes"
    | "opted_out"
    | "unread"
    | "last_message_at"
    | "last_inbound_at"
    | "phone"
    | "whatsapp"
    | "is_mobile"
    | "deal_value"
    | "closed_at"
    | "plano"
    | "pagamento"
    | "valor_mensal"
    | "agente_pausado"
    | "agente_resumo"
    | "na_fila_em"
    | "followups"
    | "ultimo_followup_em"
  >
>;

export async function updateLead(id: string, patch: LeadPatch): Promise<Lead | null> {
  const changes = { ...patch, updated_at: new Date().toISOString() };
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").update(changes).eq("id", id).select().maybeSingle();
    if (error) throw new Error(error.message);
    return data as Lead | null;
  }
  const leads = await readLeads();
  const lead = leads.find((l) => l.id === id);
  if (!lead) return null;
  Object.assign(lead, changes);
  await writeJson(LEADS_FILE, leads);
  return lead;
}

export async function deleteLead(id: string): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db.from("leads").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await writeJson(LEADS_FILE, (await readLeads()).filter((l) => l.id !== id));
  await writeJson(MESSAGES_FILE, (await readJson<Message>(MESSAGES_FILE)).filter((m) => m.lead_id !== id));
}

// ---------- mensagens ----------

export async function listMessages(leadId: string): Promise<Message[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db
      .from("messages")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return data as Message[];
  }
  return (await readJson<Message>(MESSAGES_FILE))
    .filter((m) => m.lead_id === leadId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Última mensagem de cada lead, para a lista de conversas. */
export async function lastMessages(leadIds: string[]): Promise<Map<string, Message>> {
  const out = new Map<string, Message>();
  if (!leadIds.length) return out;
  const db = supabase();
  let rows: Message[];
  if (db) {
    const { data, error } = await db
      .from("messages")
      .select("*")
      .in("lead_id", leadIds)
      .order("created_at", { ascending: false })
      .limit(leadIds.length * 20);
    if (error) throw new Error(error.message);
    rows = data as Message[];
  } else {
    rows = (await readJson<Message>(MESSAGES_FILE)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  for (const m of rows) if (!out.has(m.lead_id)) out.set(m.lead_id, m);
  return out;
}

export async function addMessage(
  msg: Omit<Message, "id" | "created_at" | "error"> & { error?: string | null },
): Promise<Message> {
  const row = { ...msg, error: msg.error ?? null, ia: msg.ia ?? false };
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("messages").insert(row).select().single();
    if (error) throw new Error(error.message);
    return data as Message;
  }
  const saved: Message = { ...row, id: randomUUID(), created_at: new Date().toISOString() };
  const all = await readJson<Message>(MESSAGES_FILE);
  all.push(saved);
  await writeJson(MESSAGES_FILE, all);
  return saved;
}

export async function messageExists(waMessageId: string): Promise<boolean> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("messages").select("id").eq("wa_message_id", waMessageId).maybeSingle();
    if (error) throw new Error(error.message);
    return !!data;
  }
  return (await readJson<Message>(MESSAGES_FILE)).some((m) => m.wa_message_id === waMessageId);
}

const STATUS_RANK: Record<MessageStatus, number> = { sent: 1, delivered: 2, read: 3, failed: 4, received: 0 };

/** Atualiza entregue/lido/falhou. Nunca volta um status (ex.: "lido" não vira "entregue"). */
export async function updateMessageStatus(waMessageId: string, status: MessageStatus, error?: string) {
  const db = supabase();
  if (db) {
    const { data } = await db.from("messages").select("status").eq("wa_message_id", waMessageId).maybeSingle();
    if (!data || STATUS_RANK[status] <= STATUS_RANK[data.status as MessageStatus]) return;
    const { error: e } = await db
      .from("messages")
      .update({ status, error: error ?? null })
      .eq("wa_message_id", waMessageId);
    if (e) throw new Error(e.message);
    return;
  }
  const all = await readJson<Message>(MESSAGES_FILE);
  const m = all.find((x) => x.wa_message_id === waMessageId);
  if (!m || STATUS_RANK[status] <= STATUS_RANK[m.status]) return;
  m.status = status;
  m.error = error ?? null;
  await writeJson(MESSAGES_FILE, all);
}

/** Todas as mensagens desde `sinceIso` (sem o texto), para os gráficos do Início. */
export async function messagesSince(sinceIso: string): Promise<Pick<Message, "lead_id" | "direction" | "kind" | "created_at">[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db
      .from("messages")
      .select("lead_id, direction, kind, created_at")
      .gte("created_at", sinceIso)
      .limit(10000);
    if (error) throw new Error(error.message);
    return data as Pick<Message, "lead_id" | "direction" | "kind" | "created_at">[];
  }
  return (await readJson<Message>(MESSAGES_FILE)).filter((m) => m.created_at >= sinceIso);
}

/** Data da primeira abordagem que o número já fez (para o aquecimento). */
export async function primeiraAbordagem(): Promise<string | null> {
  const db = supabase();
  if (db) {
    const { data, error } = await db
      .from("messages")
      .select("created_at")
      .eq("direction", "out")
      .eq("kind", "template")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.created_at as string | undefined) ?? null;
  }
  const datas = (await readJson<Message>(MESSAGES_FILE))
    .filter((m) => m.direction === "out" && m.kind === "template")
    .map((m) => m.created_at)
    .sort();
  return datas[0] ?? null;
}

/** Quantas primeiras mensagens (modelos) saíram desde `sinceIso`. Usado no limite diário. */
export async function countTemplatesSince(sinceIso: string): Promise<number> {
  const db = supabase();
  if (db) {
    const { count, error } = await db
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("direction", "out")
      .eq("kind", "template")
      .gte("created_at", sinceIso);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  return (await readJson<Message>(MESSAGES_FILE)).filter(
    (m) => m.direction === "out" && m.kind === "template" && m.created_at >= sinceIso,
  ).length;
}
