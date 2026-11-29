"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Loader2, MapPin, Phone, Plus, Search, Star } from "lucide-react";
import { Badge, Button, Notice, PageHeader } from "@/components/ui";
import { SITE_INFO, type PlaceResult } from "@/lib/types";

type Result = PlaceResult & { saved: boolean };

const NICHES = ["Pizzaria", "Lanchonete", "Hamburgueria", "Salgados", "Restaurante", "Barbearia"];

export default function Buscar() {
  const [niche, setNiche] = useState("Pizzaria");
  const [custom, setCustom] = useState("");
  const [city, setCity] = useState("");
  const [onlyNoSite, setOnlyNoSite] = useState(true);
  const [onlyMobile, setOnlyMobile] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [searched, setSearched] = useState({ niche: "", city: "" });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<number | null>(null);

  const query = custom.trim() || niche;

  const visible = useMemo(
    () =>
      (results ?? []).filter(
        (r) => (!onlyNoSite || r.site_status !== "tem_site") && (!onlyMobile || r.is_mobile),
      ),
    [results, onlyNoSite, onlyMobile],
  );
  const selectable = visible.filter((r) => !r.saved);
  const noSiteCount = (results ?? []).filter((r) => r.site_status !== "tem_site").length;
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.place_id));

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setError("");
    setAdded(null);
    setSelected(new Set());
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ niche: query, city }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults(data.results);
      setDemo(data.demo);
      setSearched({ niche: query, city: city.trim() });
    } catch (err) {
      setError((err as Error).message || "Não consegui buscar agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(selectable.map((r) => r.place_id)));
  }

  async function addToBoard() {
    const items = (results ?? []).filter((r) => selected.has(r.place_id));
    setAdding(true);
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, niche: searched.niche, city: searched.city }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults((rs) => rs?.map((r) => (selected.has(r.place_id) ? { ...r, saved: true } : r)) ?? null);
      setSelected(new Set());
      setAdded(data.added);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Buscar clientes"
        subtitle="Escolha um tipo de negócio e uma cidade. Eu mostro quem ainda não tem site próprio."
      />

      <form onSubmit={search} className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <Step n={1} title="Que tipo de negócio?">
          <div className="flex flex-wrap gap-2">
            {NICHES.map((n) => {
              const active = !custom.trim() && niche === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setNiche(n);
                    setCustom("");
                  }}
                  aria-pressed={active}
                  className={`h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                    active
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface hover:border-brand hover:text-brand"
                  }`}
                >
                  {n}
                </button>
              );
            })}
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Outro: ex. açaí, doceria..."
              aria-label="Outro tipo de negócio"
              className={`h-10 min-w-0 flex-1 basis-48 rounded-full border bg-surface px-4 text-sm outline-none focus:border-brand ${
                custom.trim() ? "border-brand" : "border-line"
              }`}
            />
          </div>
        </Step>

        <Step n={2} title="Em qual cidade?">
          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted" />
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ex: Santo André, SP"
              aria-label="Cidade"
              className="h-12 w-full rounded-xl border border-line bg-bg pr-4 pl-12 outline-none focus:border-brand focus:bg-surface"
            />
          </div>
        </Step>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            Vou procurar <strong className="text-ink">{query.toLowerCase()}</strong>
            {city.trim() ? (
              <>
                {" "}
                em <strong className="text-ink">{city.trim()}</strong>
              </>
            ) : null}
            .
          </p>
          <Button type="submit" size="lg" disabled={loading || !city.trim()} className="sm:w-48">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
            {loading ? "Buscando..." : "Buscar"}
          </Button>
        </div>
      </form>

      <div className="mt-6 space-y-3">
        {demo && results && (
          <Notice>
            <strong>Modo de exemplo.</strong> Estes negócios são fictícios. Configure a chave do Google
            (veja o LEIAME) para buscar lugares reais.
          </Notice>
        )}
        {error && <Notice tone="red">{error}</Notice>}
        {added !== null && (
          <Notice tone="blue">
            {added === 0 ? "Esses já estavam no quadro." : `${added} ${added === 1 ? "negócio adicionado" : "negócios adicionados"} ao quadro.`}{" "}
            <Link href="/quadro" className="font-semibold underline">
              Ver no quadro
            </Link>
          </Notice>
        )}
      </div>

      {results && (
        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {results.length} lugares encontrados
              </h2>
              <p className="text-sm text-muted">
                {noSiteCount} sem site próprio. Mostrando {visible.length}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Toggle checked={onlyNoSite} onChange={setOnlyNoSite} label="Só sem site próprio" />
              <Toggle checked={onlyMobile} onChange={setOnlyMobile} label="Só celular (WhatsApp)" />
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center text-muted">
              Nenhum resultado com esses filtros. Tente desligar um filtro ou buscar outra cidade.
            </div>
          ) : (
            <>
              {selectable.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAll}
                  className="mb-2 flex items-center gap-2 rounded-lg px-1 py-1 text-sm font-medium text-muted hover:text-ink"
                >
                  <CheckBox checked={allSelected} />
                  {allSelected ? "Desmarcar todos" : `Selecionar todos (${selectable.length})`}
                </button>
              )}
              <ul className="grid gap-3 sm:grid-cols-2">
                {visible.map((r) => (
                  <ResultCard key={r.place_id} r={r} checked={selected.has(r.place_id)} onToggle={() => toggle(r.place_id)} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {!results && !loading && (
        <div className="mt-10 grid gap-4 text-sm sm:grid-cols-3">
          <HowItWorks n={1} title="Busque" text="Escolha o nicho e a cidade. A busca usa o Google Maps." />
          <HowItWorks n={2} title="Selecione" text="Marque quem não tem site e tem celular. Esses são os melhores leads." />
          <HowItWorks n={3} title="Acompanhe" text="No quadro, arraste cada negócio conforme a conversa avança." />
        </div>
      )}

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-40 px-4 md:bottom-6 md:left-64">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl bg-ink p-3 pl-5 text-white shadow-xl">
            <span className="text-sm font-medium">
              {selected.size} {selected.size === 1 ? "selecionado" : "selecionados"}
            </span>
            <Button onClick={addToBoard} disabled={adding}>
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Adicionar ao quadro
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className={n > 1 ? "mt-6" : ""}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong">
          {n}
        </span>
        <span className="font-semibold">{title}</span>
      </div>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors ${
        checked ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface text-muted"
      }`}
    >
      <span className={`relative h-4 w-7 rounded-full transition-colors ${checked ? "bg-brand" : "bg-black/20"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${checked ? "left-3.5" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
        checked ? "border-brand bg-brand text-white" : "border-black/25 bg-surface"
      }`}
    >
      {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  );
}

function ResultCard({ r, checked, onToggle }: { r: Result; checked: boolean; onToggle: () => void }) {
  const siteTone = r.site_status === "sem_site" ? "green" : r.site_status === "so_rede_social" ? "amber" : "gray";
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        disabled={r.saved}
        className={`flex h-full w-full gap-3 rounded-2xl border bg-surface p-4 text-left transition-all ${
          r.saved
            ? "cursor-default border-line opacity-60"
            : checked
              ? "border-brand ring-2 ring-brand/20"
              : "border-line hover:border-black/20 hover:shadow-sm"
        }`}
      >
        <div className="pt-0.5">{r.saved ? <Check className="h-5 w-5 text-brand" /> : <CheckBox checked={checked} />}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold leading-snug">{r.name}</span>
            {r.rating != null && (
              <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {r.rating.toFixed(1)}
                <span className="text-xs">({r.reviews})</span>
              </span>
            )}
          </div>
          {r.address && <p className="mt-0.5 truncate text-sm text-muted">{r.address}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {r.saved && <Badge tone="blue">Já está no quadro</Badge>}
            <Badge tone={siteTone}>{SITE_INFO[r.site_status].label}</Badge>
            {r.phone ? (
              <Badge tone={r.is_mobile ? "green" : "gray"}>
                <Phone className="h-3 w-3" />
                {r.is_mobile ? "Celular" : "Fixo"} · {r.phone}
              </Badge>
            ) : (
              <Badge tone="red">Sem telefone</Badge>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

function HowItWorks({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <span className="text-xs font-bold text-brand">PASSO {n}</span>
      <p className="mt-1 font-semibold">{title}</p>
      <p className="mt-1 text-muted">{text}</p>
    </div>
  );
}
