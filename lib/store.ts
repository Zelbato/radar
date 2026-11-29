import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Lead, LeadStatus, PlaceResult } from "./types";

/**
 * Guarda os leads no Supabase quando configurado.
 * Sem Supabase, usa data/leads.json (bom para testar no seu computador;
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

const FILE = path.join(process.cwd(), "data", "leads.json");

async function readFile(): Promise<Lead[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Lead[];
  } catch {
    return [];
  }
}

async function writeFile(leads: Lead[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(leads, null, 2));
}

export async function listLeads(): Promise<Lead[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("*").order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data as Lead[];
  }
  const leads = await readFile();
  return leads.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function savedPlaceIds(): Promise<Set<string>> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").select("place_id");
    if (error) throw new Error(error.message);
    return new Set((data ?? []).map((r) => r.place_id as string));
  }
  return new Set((await readFile()).map((l) => l.place_id));
}

/** Adiciona ao quadro como "novo". Ignora quem já está salvo. Retorna quantos entraram. */
export async function addLeads(items: PlaceResult[], niche: string, city: string): Promise<number> {
  const now = new Date().toISOString();
  const rows = items.map((p) => ({
    ...p,
    niche,
    city,
    status: "novo" as LeadStatus,
    notes: "",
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

  const leads = await readFile();
  const existing = new Set(leads.map((l) => l.place_id));
  const fresh = rows
    .filter((r) => !existing.has(r.place_id))
    .map((r) => ({ ...r, id: randomUUID(), created_at: now, updated_at: now }));
  await writeFile([...leads, ...fresh]);
  return fresh.length;
}

export async function updateLead(
  id: string,
  patch: Partial<Pick<Lead, "status" | "notes">>,
): Promise<Lead | null> {
  const changes = { ...patch, updated_at: new Date().toISOString() };
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("leads").update(changes).eq("id", id).select().maybeSingle();
    if (error) throw new Error(error.message);
    return data as Lead | null;
  }
  const leads = await readFile();
  const lead = leads.find((l) => l.id === id);
  if (!lead) return null;
  Object.assign(lead, changes);
  await writeFile(leads);
  return lead;
}

export async function deleteLead(id: string): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db.from("leads").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await writeFile((await readFile()).filter((l) => l.id !== id));
}
