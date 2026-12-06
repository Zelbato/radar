"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Flame,
  History,
  LayoutGrid,
  Loader2,
  Map as MapaIcone,
  MapPin,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Table2,
  X,
} from "lucide-react";
import { BuscaSkeleton } from "@/components/Skeleton";
import { Badge, Button, Notice, PageHeader } from "@/components/ui";
import { FichaEmpresa } from "@/components/FichaEmpresa";
import { MapaResultados } from "@/components/MapaResultados";
import { baixarPlanilha } from "@/lib/exportar";
import { POTENCIAL_INFO, faixa, notaDoLead } from "@/lib/potencial";
import { useConfig } from "@/lib/useConfig";
import { GRUPOS_NICHOS, NICHOS } from "@/lib/nichos";
import { SITE_INFO, type PlaceResult, type SiteStatus } from "@/lib/types";

type Result = PlaceResult & { niche: string; saved: boolean };

const MAX_NICHOS = 4;

type Tel = "celular" | "fixo" | "sem";
type Ordem = "melhores" | "perto" | "avaliacoes" | "nota" | "nome";
const RAIOS = [0, 5, 10, 25, 50] as const;
type Raio = (typeof RAIOS)[number];

interface Filtros {
  site: SiteStatus[];
  tel: Tel[];
  notaMin: number;
  avalMin: number;
  /** Nota do Radar mínima (0 a 100). */
  radarMin: number;
  nichos: string[]; // vazio = todos
  esconderSalvos: boolean;
  texto: string;
}

const FILTROS_PADRAO: Filtros = {
  site: ["sem_site", "so_rede_social"],
  tel: ["celular", "fixo"],
  notaMin: 0,
  avalMin: 0,
  radarMin: 0,
  nichos: [],
  esconderSalvos: true,
  texto: "",
};

const ORDENS: { valor: Ordem; label: string }[] = [
  { valor: "melhores", label: "Maior nota do Radar" },
  { valor: "perto", label: "Mais perto" },
  { valor: "avaliacoes", label: "Mais avaliações" },
  { valor: "nota", label: "Melhor nota" },
  { valor: "nome", label: "Nome (A-Z)" },
];

interface Busca {
  niches: string[];
  city: string;
  bairro: string;
  raio: Raio;
}

const CHAVE_SESSAO = "radar:busca";
const CHAVE_RECENTES = "radar:buscas-recentes";
const CHAVE_VISTA = "radar:busca-vista";

type Vista = "cartoes" | "tabela" | "mapa";

interface BuscaSalva {
  id: string;
  nome: string;
  busca: Busca;
  filtros: Partial<Filtros>;
  ordem: Ordem;
}

const telDe = (r: Result): Tel => (!r.phone ? "sem" : r.is_mobile ? "celular" : "fixo");
const contar = <T,>(lista: T[], f: (x: T) => boolean) => lista.reduce((n, x) => n + (f(x) ? 1 : 0), 0);
const ler = <T,>(storage: "local" | "session", chave: string): T | null => {
  try {
    const v = (storage === "local" ? localStorage : sessionStorage).getItem(chave);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};
const gravar = (storage: "local" | "session", chave: string, valor: unknown) => {
  try {
    (storage === "local" ? localStorage : sessionStorage).setItem(chave, JSON.stringify(valor));
  } catch {
    // navegador sem armazenamento: só não lembra
  }
};

export default function Buscar() {
  // ---------- formulário ----------
  const [niches, setNiches] = useState<string[]>(["Pizzaria"]);
  // Só uma gaveta de tipos de negócio aberta por vez; todas começam fechadas.
  const [gavetaAberta, setGavetaAberta] = useState<string | null>(null);
  const [outro, setOutro] = useState("");
  const [city, setCity] = useState("");
  const [bairro, setBairro] = useState("");
  const [raio, setRaio] = useState<Raio>(0);
  const [recentes, setRecentes] = useState<Busca[]>([]);

  // ---------- resultados ----------
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [buscado, setBuscado] = useState<Busca | null>(null);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_PADRAO);
  const [ordem, setOrdem] = useState<Ordem>("melhores");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [naFila, setNaFila] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<{ n: number; fila: boolean } | null>(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("cartoes");
  const [salvas, setSalvas] = useState<BuscaSalva[]>([]);
  const [nomeSalvar, setNomeSalvar] = useState<string | null>(null);
  const [salvandoBusca, setSalvandoBusca] = useState(false);
  const pesos = useConfig().pesos_nota;

  // Volta para a tela e encontra a última busca do jeito que deixou.
  useEffect(() => {
    setRecentes(ler<Busca[]>("local", CHAVE_RECENTES) ?? []);
    const v = ler<Vista>("local", CHAVE_VISTA);
    if (v === "cartoes" || v === "tabela" || v === "mapa") setVista(v);
    fetch("/api/buscas-salvas")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.buscas && setSalvas(d.buscas))
      .catch(() => {});
    const s = ler<{ results: Result[]; buscado: Busca; demo: boolean; filtros: Filtros; ordem: Ordem }>("session", CHAVE_SESSAO);
    if (s?.results) {
      setResults(s.results);
      setBuscado(s.buscado);
      setDemo(s.demo);
      setFiltros({ ...FILTROS_PADRAO, ...s.filtros });
      setOrdem(s.ordem ?? "melhores");
      setNiches(s.buscado.niches);
      setCity(s.buscado.city);
      setBairro(s.buscado.bairro);
      setRaio(s.buscado.raio ?? 0);
    }
  }, []);
  useEffect(() => {
    if (results && buscado) gravar("session", CHAVE_SESSAO, { results, buscado, demo, filtros, ordem });
  }, [results, buscado, demo, filtros, ordem]);

  function alternarNicho(n: string) {
    setNiches((atual) =>
      atual.includes(n) ? atual.filter((x) => x !== n) : atual.length >= MAX_NICHOS ? atual : [...atual, n],
    );
  }
  function adicionarOutro() {
    const n = outro.trim();
    if (!n) return;
    const nome = n.charAt(0).toUpperCase() + n.slice(1);
    if (!niches.some((x) => x.toLowerCase() === nome.toLowerCase()) && niches.length < MAX_NICHOS) {
      setNiches([...niches, nome]);
    }
    setOutro("");
  }

  function mudarVista(v: Vista) {
    setVista(v);
    gravar("local", CHAVE_VISTA, v);
  }

  async function buscar(b: Busca, depois?: { filtros: Partial<Filtros>; ordem: Ordem }) {
    if (!b.city.trim() || !b.niches.length) return;
    setLoading(true);
    setError("");
    setAdded(null);
    setSelected(new Set());
    setFiltrosAbertos(false);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(b),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const busca: Busca = { niches: b.niches, city: b.city.trim(), bairro: b.bairro.trim(), raio: b.raio };
      setResults(data.results);
      setDemo(data.demo);
      if (data.aviso) setError(`Mostrando só parte da busca. ${data.aviso}`);
      setBuscado(busca);
      setFiltros((f) => (depois ? { ...FILTROS_PADRAO, ...depois.filtros } : { ...f, nichos: [], texto: "" }));
      if (depois) setOrdem(depois.ordem);
      setOrdem((o) => (o === "perto" && !b.raio ? "melhores" : b.raio && o === "melhores" ? o : o));
      const novas = [busca, ...recentes.filter((r) => JSON.stringify(r) !== JSON.stringify(busca))].slice(0, 5);
      setRecentes(novas);
      gravar("local", CHAVE_RECENTES, novas);
    } catch (err) {
      setError((err as Error).message || "Não consegui buscar agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const extra = outro.trim() ? [outro.trim().charAt(0).toUpperCase() + outro.trim().slice(1)] : [];
    const lista = [...new Set([...niches, ...extra])].slice(0, MAX_NICHOS);
    if (extra.length) {
      setNiches(lista);
      setOutro("");
    }
    buscar({ niches: lista, city, bairro, raio });
  }

  function repetir(b: Busca) {
    setNiches(b.niches);
    setCity(b.city);
    setBairro(b.bairro);
    setRaio(b.raio ?? 0);
    buscar({ ...b, raio: b.raio ?? 0 });
  }

  // ---------- buscas salvas ----------
  async function salvarBusca() {
    const nome = nomeSalvar?.trim();
    if (!nome || !buscado) return;
    setSalvandoBusca(true);
    try {
      const r = await fetch("/api/buscas-salvas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, busca: buscado, filtros: { ...filtros, texto: "" }, ordem }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSalvas(d.buscas);
      setNomeSalvar(null);
    } catch (e) {
      setError((e as Error).message || "Não consegui salvar a busca.");
    } finally {
      setSalvandoBusca(false);
    }
  }

  function aplicarSalva(s: BuscaSalva) {
    const b = { ...s.busca, raio: (s.busca.raio ?? 0) as Raio };
    setNiches(b.niches);
    setCity(b.city);
    setBairro(b.bairro);
    setRaio(b.raio);
    buscar(b, { filtros: s.filtros, ordem: s.ordem });
  }

  async function apagarSalva(id: string) {
    setSalvas((l) => l.filter((x) => x.id !== id));
    await fetch(`/api/buscas-salvas?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  }

  // ---------- filtros e ordem ----------
  const notas = useMemo(() => new Map((results ?? []).map((r) => [r.place_id, notaDoLead(r, pesos)])), [results, pesos]);
  const nota = (r: Result) => notas.get(r.place_id) ?? 0;

  const visiveis = useMemo(() => {
    const q = filtros.texto.trim().toLowerCase();
    const lista = (results ?? []).filter(
      (r) =>
        filtros.site.includes(r.site_status) &&
        filtros.tel.includes(telDe(r)) &&
        (r.rating ?? 0) >= filtros.notaMin &&
        (r.reviews ?? 0) >= filtros.avalMin &&
        (notas.get(r.place_id) ?? 0) >= filtros.radarMin &&
        (!filtros.nichos.length || filtros.nichos.includes(r.niche)) &&
        (!filtros.esconderSalvos || !r.saved) &&
        (!q || `${r.name} ${r.address ?? ""}`.toLowerCase().includes(q)),
    );
    const por: Record<Ordem, (a: Result, b: Result) => number> = {
      melhores: (a, b) => (notas.get(b.place_id) ?? 0) - (notas.get(a.place_id) ?? 0) || (b.reviews ?? 0) - (a.reviews ?? 0),
      perto: (a, b) => (a.distancia_km ?? 999) - (b.distancia_km ?? 999),
      avaliacoes: (a, b) => (b.reviews ?? 0) - (a.reviews ?? 0),
      nota: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviews ?? 0) - (a.reviews ?? 0),
      nome: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
    };
    return [...lista].sort(por[ordem]);
  }, [results, filtros, ordem, notas]);

  const selecionaveis = visiveis.filter((r) => !r.saved);
  const melhores = selecionaveis.filter((r) => faixa(nota(r)) === "alto");
  const todosMarcados = selecionaveis.length > 0 && selecionaveis.every((r) => selected.has(r.place_id));
  const filtrosAtivos =
    Number(JSON.stringify([...filtros.site].sort()) !== JSON.stringify([...FILTROS_PADRAO.site].sort())) +
    Number(JSON.stringify([...filtros.tel].sort()) !== JSON.stringify([...FILTROS_PADRAO.tel].sort())) +
    Number(filtros.notaMin > 0) +
    Number(filtros.avalMin > 0) +
    Number(filtros.radarMin > 0) +
    Number(filtros.nichos.length > 0) +
    Number(!filtros.esconderSalvos);

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addToBoard(ids: Set<string> = selected, fila: boolean = naFila) {
    if (!buscado) return;
    const items = (results ?? []).filter((r) => ids.has(r.place_id));
    setAdding(true);
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, niche: buscado.niches[0], city: buscado.city, naFila: fila }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults((rs) => rs?.map((r) => (ids.has(r.place_id) ? { ...r, saved: true } : r)) ?? null);
      setSelected((s) => new Set([...s].filter((id) => !ids.has(id))));
      setAdded({ n: data.added, fila });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdding(false);
    }
  }

  const resumo = results && {
    total: results.length,
    semSite: contar(results, (r) => r.site_status !== "tem_site"),
    celular: contar(results, (r) => r.is_mobile),
    otimos: contar(results, (r) => !r.saved && faixa(notas.get(r.place_id) ?? 0) === "alto"),
    salvos: contar(results, (r) => r.saved),
  };

  const painelFiltros = (compacto: boolean) => (
    <PainelFiltros
      compacto={compacto}
      results={results ?? []}
      filtros={filtros}
      setFiltros={setFiltros}
      nichos={buscado?.niches ?? []}
      ativos={filtrosAtivos}
    />
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Buscar clientes"
        subtitle="Escolha os tipos de negócio e a cidade. O Radar procura no Google Maps e mostra primeiro quem tem mais chance de fechar."
      />

      {/* ---------- 1. O que e onde ---------- */}
      <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-6">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <Rotulo n={1}>Que tipo de negócio?</Rotulo>
          <span className="text-xs text-muted">
            {niches.length}/{MAX_NICHOS} escolhidos
          </span>
        </div>
        <div className="mb-3 grid gap-2">
          {GRUPOS_NICHOS.map(({ grupo, nichos }) => {
            const aberta = gavetaAberta === grupo;
            const escolhidos = nichos.filter((n) => niches.includes(n.nome)).length;
            return (
              <div key={grupo} className="rounded-xl border border-line">
                <button
                  type="button"
                  onClick={() => setGavetaAberta(aberta ? null : grupo)}
                  aria-expanded={aberta}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-bg/60"
                >
                  <span className="flex-1">{grupo}</span>
                  {escolhidos > 0 && (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-strong">
                      {escolhidos} {escolhidos === 1 ? "escolhido" : "escolhidos"}
                    </span>
                  )}
                  <ChevronDown className={`h-4 w-4 text-muted transition-transform ${aberta ? "rotate-180" : ""}`} />
                </button>
                {aberta && (
                  <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
                    {nichos.map(({ nome, emoji }) => {
                      const ativo = niches.includes(nome);
                      const cheio = !ativo && niches.length >= MAX_NICHOS;
                      return (
                        <button
                          key={nome}
                          type="button"
                          onClick={() => alternarNicho(nome)}
                          disabled={cheio}
                          aria-pressed={ativo}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-40 ${
                            ativo ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand hover:text-brand"
                          }`}
                        >
                          <span aria-hidden>{emoji}</span>
                          {nome}
                          {ativo && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {niches
            .filter((n) => !NICHOS.some((x) => x.nome === n))
            .map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => alternarNicho(n)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand bg-brand px-3.5 text-sm font-medium text-white"
                aria-label={`Tirar ${n}`}
              >
                {n} <X className="h-3.5 w-3.5" />
              </button>
            ))}
          <div className="flex h-10 min-w-0 flex-1 basis-56 items-center rounded-full border border-line bg-surface pr-1 pl-4 focus-within:border-brand">
            <input
              value={outro}
              onChange={(e) => setOutro(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarOutro();
                }
              }}
              placeholder="Outro: ex. sorveteria, academia..."
              aria-label="Outro tipo de negócio"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            {outro.trim() && (
              <button type="button" onClick={adicionarOutro} className="flex h-8 items-center gap-1 rounded-full bg-brand-soft px-3 text-xs font-semibold text-brand-strong">
                <Plus className="h-3.5 w-3.5" /> Incluir
              </button>
            )}
          </div>
        </div>

        <div className="mt-6">
          <Rotulo n={2}>Onde?</Rotulo>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="relative block">
              <span className="sr-only">Cidade</span>
              <MapPin className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted" />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Cidade, ex: Santo André, SP"
                className="h-12 w-full rounded-xl border border-line bg-bg pr-4 pl-12 outline-none focus:border-brand focus:bg-surface"
              />
            </label>
            <label className="block">
              <span className="sr-only">Bairro (opcional)</span>
              <input
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                placeholder="Bairro (opcional), ex: Centro"
                className="h-12 w-full rounded-xl border border-line bg-bg px-4 outline-none focus:border-brand focus:bg-surface"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 sm:order-last sm:col-span-3">
              <span className="text-sm font-medium text-muted">Distância:</span>
              {RAIOS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRaio(km)}
                  aria-pressed={raio === km}
                  className={`h-8 rounded-full border px-3 text-sm font-medium transition-colors ${
                    raio === km ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface hover:border-brand"
                  }`}
                >
                  {km ? `Até ${km} km` : "Só a cidade"}
                </button>
              ))}
            </div>
            <Button type="submit" size="lg" disabled={loading || !city.trim() || (!niches.length && !outro.trim())} className="order-last sm:order-none sm:w-44">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              {loading ? "Buscando..." : "Buscar"}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted">
            {raio
              ? `Procura em volta do ${bairro.trim() ? "bairro" : "centro da cidade"}, até ${raio} km. Bom para pegar cidades vizinhas.`
              : "Dica: buscar por bairro traz lugares diferentes. O Google mostra no máximo 60 por tipo de negócio."}
          </p>
        </div>

        {salvas.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Bookmark className="h-3.5 w-3.5" /> Buscas salvas:
            </span>
            {salvas.map((sv) => (
              <span key={sv.id} className="inline-flex max-w-full items-center rounded-full border border-brand/30 bg-brand-soft text-xs font-semibold text-brand-strong">
                <button
                  type="button"
                  onClick={() => aplicarSalva(sv)}
                  disabled={loading}
                  title={`${sv.busca.niches.join(", ")} · ${sv.busca.city}${sv.busca.raio ? ` · ${sv.busca.raio} km` : ""}`}
                  className="truncate py-1 pr-1 pl-3 hover:underline"
                >
                  {sv.nome}
                </button>
                <button type="button" onClick={() => apagarSalva(sv.id)} aria-label={`Apagar ${sv.nome}`} className="rounded-full p-1 pr-2 opacity-60 hover:opacity-100">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {recentes.length > 0 && (
          <div className={`flex flex-wrap items-center gap-2 ${salvas.length ? "mt-3" : "mt-5 border-t border-line pt-4"}`}>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <History className="h-3.5 w-3.5" /> Buscas recentes:
            </span>
            {recentes.map((r) => (
              <button
                key={JSON.stringify(r)}
                type="button"
                onClick={() => repetir(r)}
                disabled={loading}
                className="max-w-full truncate rounded-full bg-bg px-3 py-1 text-xs font-medium text-ink hover:bg-brand-soft hover:text-brand-strong"
              >
                {r.niches.join(", ")} · {r.bairro ? `${r.bairro}, ` : ""}
                {r.city}
                {r.raio ? ` · ${r.raio} km` : ""}
              </button>
            ))}
          </div>
        )}
      </form>

      <div className="mt-6 space-y-3">
        {demo && results && (
          <Notice>
            <strong>Modo de exemplo.</strong> Estes negócios são fictícios. Configure a chave do Google (veja o LEIAME)
            para buscar lugares reais.
          </Notice>
        )}
        {error && <Notice tone="red">{error}</Notice>}
        {added && (
          <Notice tone="blue">
            {added.n === 0
              ? "Esses já estavam no quadro."
              : `${added.n} ${added.n === 1 ? "negócio adicionado" : "negócios adicionados"} ao quadro${added.fila ? " e colocados na fila automática" : ""}.`}{" "}
            <Link href="/quadro" className="font-semibold underline">
              Ver no quadro
            </Link>
          </Notice>
        )}
      </div>

      {loading && <BuscaSkeleton />}

      {/* ---------- 2. Resultados ---------- */}
      {results && resumo && buscado && !loading && (
        <section className="mt-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
            <h2 className="text-lg font-bold">
              {resumo.total} lugares {buscado.raio ? `até ${buscado.raio} km de` : "em"} {buscado.bairro ? `${buscado.bairro}, ` : ""}
              {buscado.city}
            </h2>
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              <Resumo valor={resumo.semSite} rotulo="sem site próprio" />
              <Resumo valor={resumo.celular} rotulo="com celular" />
              <Resumo valor={resumo.otimos} rotulo="ótimos clientes" destaque />
              {resumo.salvos > 0 && <Resumo valor={resumo.salvos} rotulo="já no quadro" />}
            </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {nomeSalvar === null ? (
                <Button variant="secondary" onClick={() => setNomeSalvar(`${buscado.niches.join(" + ")} · ${buscado.bairro || buscado.city}`)}>
                  <BookmarkPlus className="h-4 w-4" /> Salvar busca
                </Button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    salvarBusca();
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-brand bg-surface p-1 pl-3"
                >
                  <input
                    autoFocus
                    value={nomeSalvar}
                    onChange={(e) => setNomeSalvar(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setNomeSalvar(null)}
                    aria-label="Nome da busca"
                    maxLength={50}
                    className="w-44 min-w-0 bg-transparent text-sm outline-none"
                  />
                  <Button type="submit" disabled={salvandoBusca || !nomeSalvar.trim()} className="h-8 px-3">
                    {salvandoBusca ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Salvar
                  </Button>
                  <button type="button" onClick={() => setNomeSalvar(null)} className="rounded-lg p-1.5 text-muted hover:bg-bg" aria-label="Cancelar">
                    <X className="h-4 w-4" />
                  </button>
                </form>
              )}
              <Button
                variant="secondary"
                disabled={!visiveis.length && !selected.size}
                onClick={() => {
                  const lista = selected.size ? (results ?? []).filter((r) => selected.has(r.place_id)) : visiveis;
                  const nomeArq = `radar-${buscado.niches.join("-")}-${buscado.city}`
                    .toLowerCase()
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .replace(/[^a-z0-9]+/g, "-");
                  baixarPlanilha(lista, (r) => notaDoLead(r, pesos), `${nomeArq}.csv`);
                }}
                title="Abre no Excel e no Google Planilhas"
              >
                <Download className="h-4 w-4" />
                {selected.size ? `Baixar ${selected.size} selecionados` : `Baixar planilha (${visiveis.length})`}
              </Button>
            </div>
          </div>

          <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-6">
            <aside className="hidden lg:block">
              <div className="sticky top-20 rounded-2xl border border-line bg-surface p-4">{painelFiltros(false)}</div>
            </aside>

            <div className="min-w-0">
              {/* barra de ferramentas */}
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1 basis-48">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={filtros.texto}
                    onChange={(e) => setFiltros({ ...filtros, texto: e.target.value })}
                    placeholder="Procurar pelo nome ou rua"
                    aria-label="Procurar nos resultados"
                    className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-sm outline-none focus:border-brand"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFiltrosAbertos(true)}
                  className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" /> Filtros
                  {filtrosAtivos > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs text-white">{filtrosAtivos}</span>
                  )}
                </button>
                <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface pr-2 pl-3 text-sm">
                  <ArrowUpDown className="h-4 w-4 shrink-0 text-muted" />
                  <span className="sr-only">Ordenar</span>
                  <select
                    value={ordem}
                    onChange={(e) => setOrdem(e.target.value as Ordem)}
                    className="h-full bg-transparent font-medium outline-none"
                  >
                    {ORDENS.filter((o) => o.valor !== "perto" || buscado.raio).map((o) => (
                      <option key={o.valor} value={o.valor}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex h-10 rounded-xl border border-line bg-surface p-1" role="group" aria-label="Como ver os resultados">
                  {(
                    [
                      ["cartoes", "Cartões", LayoutGrid],
                      ["tabela", "Tabela", Table2],
                      ["mapa", "Mapa", MapaIcone],
                    ] as const
                  ).map(([v, rotulo, Icone]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => mudarVista(v)}
                      aria-pressed={vista === v}
                      title={rotulo}
                      className={`flex items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                        vista === v ? "bg-brand text-white" : "text-muted hover:text-ink"
                      }`}
                    >
                      <Icone className="h-4 w-4" />
                      <span className="hidden sm:inline">{rotulo}</span>
                    </button>
                  ))}
                </div>
              </div>

              {visiveis.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-muted">
                    Mostrando <strong className="text-ink">{visiveis.length}</strong> de {resumo.total}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {melhores.length > 0 && !melhores.every((r) => selected.has(r.place_id)) && (
                      <button
                        type="button"
                        onClick={() => setSelected(new Set([...selected, ...melhores.map((r) => r.place_id)]))}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#fff1cc] px-3 text-sm font-semibold text-[#8a4b00] hover:bg-[#ffe8a8]"
                      >
                        <Sparkles className="h-4 w-4" /> Marcar os {melhores.length} ótimos
                      </button>
                    )}
                    {selecionaveis.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelected(todosMarcados ? new Set() : new Set(selecionaveis.map((r) => r.place_id)))
                        }
                        className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm font-medium hover:border-brand"
                      >
                        <CheckBox checked={todosMarcados} pequeno />
                        {todosMarcados ? "Desmarcar todos" : `Marcar todos (${selecionaveis.length})`}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {visiveis.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
                  <p className="font-semibold">Nenhum lugar com esses filtros</p>
                  <p className="mt-1 text-sm text-muted">Tente afrouxar um filtro ou buscar outro bairro.</p>
                  {filtrosAtivos > 0 && (
                    <Button variant="secondary" className="mt-4" onClick={() => setFiltros({ ...FILTROS_PADRAO, texto: "" })}>
                      Limpar filtros
                    </Button>
                  )}
                </div>
              ) : vista === "mapa" ? (
                <MapaResultados
                  lugares={visiveis}
                  nota={(r) => notas.get(r.place_id) ?? 0}
                  selecionados={selected}
                  onAbrir={setFichaId}
                />
              ) : vista === "tabela" ? (
                <TabelaResultados
                  lugares={visiveis}
                  nota={nota}
                  selecionados={selected}
                  onToggle={toggle}
                  onAbrir={setFichaId}
                  mostrarNicho={buscado.niches.length > 1}
                  mostrarDistancia={!!buscado.raio}
                />
              ) : (
                <ul className="grid gap-3 xl:grid-cols-2">
                  {visiveis.map((r) => (
                    <ResultCard
                      key={r.place_id}
                      r={r}
                      nota={nota(r)}
                      onAbrir={() => setFichaId(r.place_id)}
                      mostrarNicho={buscado.niches.length > 1}
                      checked={selected.has(r.place_id)}
                      onToggle={() => toggle(r.place_id)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {!results && !loading && (
        <div className="mt-8 grid gap-4 text-sm sm:grid-cols-3">
          <ComoFunciona n={1} titulo="Busque" texto="Escolha até 4 tipos de negócio e a cidade. Se quiser, filtre por bairro." />
          <ComoFunciona n={2} titulo="Avalie" texto="Cada lugar ganha uma nota de 0 a 100. Toque nele para ver o diagnóstico e uma sugestão de abordagem." />
          <ComoFunciona n={3} titulo="Adicione" texto="Marque quem quiser e mande para o quadro. Pode já colocar na fila automática." />
        </div>
      )}

      {fichaId && buscado && results?.find((r) => r.place_id === fichaId) && (
        <FichaEmpresa
          empresa={results.find((r) => r.place_id === fichaId)!}
          cidade={buscado.city}
          pesos={pesos}
          onClose={() => setFichaId(null)}
          onAdicionar={(fila) => addToBoard(new Set([fichaId]), fila)}
        />
      )}

      {/* filtros no celular */}
      {filtrosAbertos && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="Filtros">
          <button className="absolute inset-0 bg-black/40" onClick={() => setFiltrosAbertos(false)} aria-label="Fechar filtros" tabIndex={-1} />
          <div className="relative flex max-h-[85dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-lg font-bold">Filtros</h2>
              <button onClick={() => setFiltrosAbertos(false)} className="rounded-xl p-2 text-muted hover:bg-bg" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4">{painelFiltros(true)}</div>
            <div className="border-t border-line px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              <Button className="w-full" size="lg" onClick={() => setFiltrosAbertos(false)}>
                Ver {visiveis.length} {visiveis.length === 1 ? "lugar" : "lugares"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* barra de seleção */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-40 px-3 md:bottom-6 md:left-auto md:w-[calc(100%-16rem)]">
          <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-ink p-3 pl-4 text-white shadow-xl">
            <span className="text-sm font-semibold">
              {selected.size} {selected.size === 1 ? "selecionado" : "selecionados"}
            </span>
            <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-white/70 underline hover:text-white">
              Limpar
            </button>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-white/90">
              <input type="checkbox" checked={naFila} onChange={(e) => setNaFila(e.target.checked)} className="h-4 w-4 accent-[#3ecf7f]" />
              <Clock className="h-4 w-4" /> Já pôr na fila automática
            </label>
            <Button onClick={() => addToBoard()} disabled={adding} className="ml-auto">
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Adicionar ao quadro
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- filtros ----------

function PainelFiltros({
  compacto,
  results,
  filtros,
  setFiltros,
  nichos,
  ativos,
}: {
  compacto: boolean;
  results: Result[];
  filtros: Filtros;
  setFiltros: (f: Filtros) => void;
  nichos: string[];
  ativos: number;
}) {
  const alternar = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  return (
    <div className="space-y-5">
      <div className={`flex items-center justify-between ${compacto && !ativos ? "hidden" : ""}`}>
        {compacto ? (
          <span className="text-sm text-muted">{ativos} {ativos === 1 ? "filtro mudado" : "filtros mudados"}</span>
        ) : (
          <span className="flex items-center gap-2 font-bold">
            <SlidersHorizontal className="h-4 w-4 text-brand" /> Filtros
          </span>
        )}
        {ativos > 0 && (
          <button type="button" onClick={() => setFiltros({ ...FILTROS_PADRAO, texto: filtros.texto })} className="text-sm font-semibold text-brand hover:underline">
            Limpar
          </button>
        )}
      </div>

      <Grupo titulo="Site">
        {(["sem_site", "so_rede_social", "tem_site"] as SiteStatus[]).map((s) => (
          <Opcao
            key={s}
            ativo={filtros.site.includes(s)}
            onClick={() => setFiltros({ ...filtros, site: alternar(filtros.site, s) })}
            rotulo={s === "so_rede_social" ? "Só Instagram/iFood" : SITE_INFO[s].label}
            n={contar(results, (r) => r.site_status === s)}
          />
        ))}
      </Grupo>

      <Grupo titulo="Telefone">
        {(
          [
            ["celular", "Celular (WhatsApp)"],
            ["fixo", "Fixo"],
            ["sem", "Sem telefone"],
          ] as [Tel, string][]
        ).map(([t, rotulo]) => (
          <Opcao
            key={t}
            ativo={filtros.tel.includes(t)}
            onClick={() => setFiltros({ ...filtros, tel: alternar(filtros.tel, t) })}
            rotulo={rotulo}
            n={contar(results, (r) => telDe(r) === t)}
          />
        ))}
      </Grupo>

      <Grupo titulo="Nota do Radar" linha>
        {[0, 50, 75].map((v) => (
          <Pilula key={v} ativo={filtros.radarMin === v} onClick={() => setFiltros({ ...filtros, radarMin: v })}>
            {v ? `${v}+` : "Qualquer"}
          </Pilula>
        ))}
      </Grupo>

      <Grupo titulo="Nota no Google" linha>
        {[0, 4, 4.5].map((v) => (
          <Pilula key={v} ativo={filtros.notaMin === v} onClick={() => setFiltros({ ...filtros, notaMin: v })}>
            {v ? `${v.toLocaleString("pt-BR")}+ ★` : "Qualquer"}
          </Pilula>
        ))}
      </Grupo>

      <Grupo titulo="Movimento (avaliações)" linha>
        {[0, 20, 100].map((v) => (
          <Pilula key={v} ativo={filtros.avalMin === v} onClick={() => setFiltros({ ...filtros, avalMin: v })}>
            {v ? `${v}+` : "Qualquer"}
          </Pilula>
        ))}
      </Grupo>

      {nichos.length > 1 && (
        <Grupo titulo="Tipo de negócio">
          {nichos.map((n) => (
            <Opcao
              key={n}
              ativo={!filtros.nichos.length || filtros.nichos.includes(n)}
              onClick={() => {
                const atual = filtros.nichos.length ? filtros.nichos : nichos;
                const novo = alternar(atual, n);
                setFiltros({ ...filtros, nichos: novo.length === nichos.length ? [] : novo });
              }}
              rotulo={n}
              n={contar(results, (r) => r.niche === n)}
            />
          ))}
        </Grupo>
      )}

      <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <span>
          <span className="block font-semibold">Esconder quem já está no quadro</span>
          <span className="text-xs text-muted">{contar(results, (r) => r.saved)} já adicionados</span>
        </span>
        <input
          type="checkbox"
          checked={filtros.esconderSalvos}
          onChange={(e) => setFiltros({ ...filtros, esconderSalvos: e.target.checked })}
          className="h-5 w-5 shrink-0 accent-[var(--color-brand)]"
        />
      </label>
    </div>
  );
}

function Grupo({ titulo, linha, children }: { titulo: string; linha?: boolean; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">{titulo}</legend>
      <div className={linha ? "flex flex-wrap gap-1.5" : "space-y-1"}>{children}</div>
    </fieldset>
  );
}

function Opcao({ ativo, onClick, rotulo, n }: { ativo: boolean; onClick: () => void; rotulo: string; n: number }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={ativo}
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm hover:bg-bg"
    >
      <CheckBox checked={ativo} pequeno />
      <span className="min-w-0 flex-1">{rotulo}</span>
      <span className="text-xs text-muted tabular-nums">{n}</span>
    </button>
  );
}

function Pilula({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`h-8 rounded-full border px-3 text-sm font-medium transition-colors ${
        ativo ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface hover:border-brand"
      }`}
    >
      {children}
    </button>
  );
}

// ---------- pedaços da tela ----------

function Rotulo({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 font-semibold">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
      {children}
    </span>
  );
}

function Resumo({ valor, rotulo, destaque }: { valor: number; rotulo: string; destaque?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
        destaque ? "bg-[#fff1cc] text-[#8a4b00]" : "border border-line bg-surface text-muted"
      }`}
    >
      {destaque && <Flame className="h-3.5 w-3.5" />}
      <strong className={destaque ? "" : "text-ink"}>{valor}</strong> {rotulo}
    </span>
  );
}

function CheckBox({ checked, pequeno }: { checked: boolean; pequeno?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-md border-2 transition-colors ${pequeno ? "h-4 w-4" : "h-5 w-5"} ${
        checked ? "border-brand bg-brand text-white" : "border-black/25 bg-surface"
      }`}
    >
      {checked && <Check className={pequeno ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={3} />}
    </span>
  );
}

function ResultCard({
  r,
  nota,
  checked,
  onToggle,
  onAbrir,
  mostrarNicho,
}: {
  r: Result;
  nota: number;
  checked: boolean;
  onToggle: () => void;
  onAbrir: () => void;
  mostrarNicho: boolean;
}) {
  const siteTone = r.site_status === "sem_site" ? "green" : r.site_status === "so_rede_social" ? "amber" : "gray";
  const pot = faixa(nota);
  const corNota =
    pot === "alto" ? "bg-[#fff1cc] text-[#8a4b00]" : pot === "medio" ? "bg-brand-soft text-brand-strong" : "bg-black/5 text-muted";
  return (
    <li
      className={`relative flex h-full gap-3 rounded-2xl border bg-surface p-4 transition-all ${
        r.saved ? "border-line" : checked ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-black/20 hover:shadow-sm"
      }`}
    >
      {/* Marcar: só a caixinha. O resto do card abre a ficha. */}
      {r.saved ? (
        <span className="relative z-10 pt-0.5" title="Já está no quadro">
          <Check className="h-5 w-5 text-brand" />
        </span>
      ) : (
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Selecionar ${r.name}`}
          onClick={onToggle}
          className="relative z-10 -m-2 self-start p-2"
        >
          <CheckBox checked={checked} />
        </button>
      )}
      <div className={`min-w-0 flex-1 ${r.saved ? "opacity-70" : ""}`}>
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={onAbrir} className="text-left leading-snug font-semibold after:absolute after:inset-0 after:rounded-2xl hover:underline">
            {r.name}
          </button>
          <span
            className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${corNota}`}
            title={`Nota do Radar: ${nota} de 100`}
          >
            <span className="text-base font-extrabold tabular-nums">{nota}</span>
          </span>
        </div>
        <p className="mt-0.5 truncate text-sm text-muted">
          {r.distancia_km != null && <strong className="font-semibold text-ink">{r.distancia_km.toLocaleString("pt-BR")} km · </strong>}
          {r.address}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {r.saved ? (
            <Badge tone="blue">Já está no quadro</Badge>
          ) : (
            pot === "alto" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1cc] px-2 py-0.5 text-xs font-semibold text-[#8a4b00]">
                <Flame className="h-3 w-3" /> {POTENCIAL_INFO.alto.label}
              </span>
            )
          )}
          {mostrarNicho && <Badge tone="gray">{r.niche}</Badge>}
          <Badge tone={siteTone}>{SITE_INFO[r.site_status].label}</Badge>
          {r.phone ? (
            <Badge tone={r.is_mobile ? "green" : "gray"}>
              <Phone className="h-3 w-3" />
              {r.is_mobile ? "Celular" : "Fixo"}
            </Badge>
          ) : (
            <Badge tone="red">Sem telefone</Badge>
          )}
          {r.rating != null && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {r.rating.toFixed(1)} ({r.reviews})
            </span>
          )}
        </div>
        <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-brand">
          Ver diagnóstico e abordagem <ExternalLink className="h-3 w-3" />
        </span>
      </div>
    </li>
  );
}

function TabelaResultados({
  lugares,
  nota,
  selecionados,
  onToggle,
  onAbrir,
  mostrarNicho,
  mostrarDistancia,
}: {
  lugares: Result[];
  nota: (r: Result) => number;
  selecionados: Set<string>;
  onToggle: (id: string) => void;
  onAbrir: (id: string) => void;
  mostrarNicho: boolean;
  mostrarDistancia: boolean;
}) {
  const th = "px-3 py-2.5 text-left text-xs font-bold tracking-wide text-muted uppercase whitespace-nowrap";
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line bg-bg/60">
          <tr>
            <th className="w-10 px-3" />
            <th className={th}>Nota</th>
            <th className={th}>Negócio</th>
            {mostrarNicho && <th className={th}>Tipo</th>}
            <th className={th}>Site</th>
            <th className={th}>Telefone</th>
            <th className={th}>Google</th>
            {mostrarDistancia && <th className={th}>Distância</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {lugares.map((r) => {
            const n = nota(r);
            const f = faixa(n);
            const marcado = selecionados.has(r.place_id);
            return (
              <tr key={r.place_id} className={`${marcado ? "bg-brand-soft/50" : "hover:bg-bg/60"} ${r.saved ? "text-muted" : ""}`}>
                <td className="px-3 py-2.5">
                  {r.saved ? (
                    <Check className="h-4 w-4 text-brand" aria-label="Já está no quadro" />
                  ) : (
                    <button type="button" role="checkbox" aria-checked={marcado} aria-label={`Selecionar ${r.name}`} onClick={() => onToggle(r.place_id)}>
                      <CheckBox checked={marcado} pequeno />
                    </button>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`inline-flex h-7 min-w-9 items-center justify-center rounded-lg px-1.5 font-extrabold tabular-nums ${
                      f === "alto" ? "bg-[#fff1cc] text-[#8a4b00]" : f === "medio" ? "bg-brand-soft text-brand-strong" : "bg-black/5 text-muted"
                    }`}
                  >
                    {n}
                  </span>
                </td>
                <td className="max-w-72 px-3 py-2.5">
                  <button type="button" onClick={() => onAbrir(r.place_id)} className="block max-w-full truncate text-left font-semibold text-ink hover:text-brand hover:underline">
                    {r.name}
                  </button>
                  <span className="block truncate text-xs text-muted">{r.saved ? "Já está no quadro" : r.address}</span>
                </td>
                {mostrarNicho && <td className="px-3 py-2.5 whitespace-nowrap">{r.niche}</td>}
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <Badge tone={r.site_status === "sem_site" ? "green" : r.site_status === "so_rede_social" ? "amber" : "gray"}>
                    {SITE_INFO[r.site_status].label}
                  </Badge>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  {r.phone ? (
                    <span className={r.is_mobile ? "font-medium text-brand-strong" : ""}>
                      {r.phone} <span className="text-xs text-muted">{r.is_mobile ? "cel" : "fixo"}</span>
                    </span>
                  ) : (
                    <span className="text-danger">Sem telefone</span>
                  )}
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  {r.rating != null ? (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {r.rating.toFixed(1)} <span className="text-xs text-muted">({r.reviews})</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                {mostrarDistancia && (
                  <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                    {r.distancia_km != null ? `${r.distancia_km.toLocaleString("pt-BR")} km` : "—"}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ComoFunciona({ n, titulo, texto }: { n: number; titulo: string; texto: string }) {
  return (
    <div className="rounded-2xl border border-line border-t-4 border-t-brand bg-surface p-5">
      <span className="text-xs font-bold text-brand">PASSO {n}</span>
      <p className="mt-1 font-semibold">{titulo}</p>
      <p className="mt-1 text-muted">{texto}</p>
    </div>
  );
}
