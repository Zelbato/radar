"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { Button } from "@/components/ui";
import { oportunidades } from "@/lib/oportunidades";
import { POTENCIAL_INFO, detalharNota, faixa, type PesosNota } from "@/lib/potencial";
import type { PlaceResult } from "@/lib/types";

export type Empresa = PlaceResult & { niche: string; saved: boolean };

interface Sugestao {
  diagnostico: string;
  mensagem: string;
  modo: "claude" | "demonstracao";
}

/** Ficha lateral de uma empresa da busca: diagnóstico digital, nota, o que vender e como abordar. */
export function FichaEmpresa({
  empresa: e,
  cidade,
  pesos,
  onClose,
  onAdicionar,
}: {
  empresa: Empresa;
  cidade: string;
  pesos: PesosNota;
  onClose: () => void;
  onAdicionar: (naFila: boolean) => Promise<void>;
}) {
  const { nota, partes: brutas, maximo } = detalharNota(e, pesos);
  // Pontos de cada critério já na escala de 0 a 100, para somarem a nota.
  const partes = Object.fromEntries(
    Object.entries(brutas).map(([k, v]) => [k, maximo ? (v * 100) / maximo : 0]),
  ) as typeof brutas;
  const pot = faixa(nota);
  const [sugestao, setSugestao] = useState<Sugestao | null>(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [adicionando, setAdicionando] = useState<null | "quadro" | "fila">(null);

  useEffect(() => {
    setSugestao(null);
    setErro("");
  }, [e.place_id]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function gerar() {
    setGerando(true);
    setErro("");
    try {
      const r = await fetch("/api/abordagem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...e, city: cidade }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSugestao(d);
    } catch (err) {
      setErro((err as Error).message || "Não consegui gerar agora.");
    } finally {
      setGerando(false);
    }
  }

  async function copiar() {
    if (!sugestao) return;
    try {
      await navigator.clipboard.writeText(sugestao.mensagem);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // sem permissão de copiar: a pessoa seleciona o texto na mão
    }
  }

  async function adicionar(naFila: boolean) {
    setAdicionando(naFila ? "fila" : "quadro");
    try {
      await onAdicionar(naFila);
    } finally {
      setAdicionando(null);
    }
  }

  const corNota = pot === "alto" ? "#c26a00" : pot === "medio" ? "var(--color-brand)" : "#8a8f8c";
  const fundoNota = pot === "alto" ? "#fff1cc" : pot === "medio" ? "var(--color-brand-soft)" : "#eef0ef";

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={e.name}>
      <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="Fechar ficha" tabIndex={-1} />
      <aside className="ficha-entra relative flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
        {/* topo */}
        <header className="border-b border-line p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl leading-tight font-bold">{e.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {e.niche}
                {cidade ? ` · ${cidade}` : ""}
                {e.distancia_km != null ? ` · ${e.distancia_km.toLocaleString("pt-BR")} km` : ""}
              </p>
            </div>
            <button onClick={onClose} className="rounded-xl p-2 text-muted hover:bg-bg hover:text-ink" aria-label="Fechar">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-4 rounded-2xl p-3" style={{ background: fundoNota }}>
            <div className="text-center" style={{ color: corNota }}>
              <span className="block text-3xl leading-none font-extrabold tabular-nums">{nota}</span>
              <span className="text-[11px] font-semibold">de 100</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold" style={{ color: corNota }}>
                {pot === "baixo" ? "Oportunidade fraca" : POTENCIAL_INFO[pot].label}
              </p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/70">
                <div className="h-full rounded-full" style={{ width: `${nota}%`, background: corNota }} />
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* diagnóstico */}
          <section>
            <h3 className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Diagnóstico digital</h3>
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              <Linha
                icone={<Globe className="h-4 w-4" />}
                rotulo="Site próprio"
                valor={e.site_status === "sem_site" ? "Não tem" : e.site_status === "so_rede_social" ? "Só rede social/app" : "Tem"}
                tom={e.site_status === "tem_site" ? "ruim" : "bom"}
                link={e.website}
                pontos={partes.site}
              />
              <Linha
                icone={<Phone className="h-4 w-4" />}
                rotulo="Telefone"
                valor={e.phone ? `${e.is_mobile ? "Celular" : "Fixo"} · ${e.phone}` : "Não tem"}
                tom={e.is_mobile ? "bom" : e.phone ? "neutro" : "ruim"}
                pontos={partes.telefone}
              />
              <Linha
                icone={<MessageCircle className="h-4 w-4" />}
                rotulo="WhatsApp"
                valor={e.is_mobile ? "Provável (é celular)" : "Não confirmado"}
                tom={e.is_mobile ? "bom" : "neutro"}
              />
              <Linha
                icone={<Star className="h-4 w-4" />}
                rotulo="Nota no Google"
                valor={e.rating != null ? `${e.rating.toLocaleString("pt-BR")} de 5` : "Sem nota"}
                tom={(e.rating ?? 0) >= 4.3 ? "bom" : "neutro"}
                pontos={partes.reputacao}
              />
              <Linha
                icone={<Star className="h-4 w-4" />}
                rotulo="Avaliações"
                valor={`${e.reviews ?? 0}`}
                tom={(e.reviews ?? 0) >= 50 ? "bom" : "neutro"}
                pontos={partes.movimento}
              />
              <Linha
                icone={<MapPin className="h-4 w-4" />}
                rotulo="Google Maps"
                valor="Abrir"
                tom="neutro"
                link={linkMaps(e)}
                copiar={linkMaps(e)}
              />
            </dl>
            {e.address && <p className="mt-2 text-xs text-muted">{e.address}</p>}
          </section>

          {/* o que vender */}
          <section>
            <h3 className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">O que dá para oferecer</h3>
            <ul className="grid gap-2">
              {oportunidades(e).map((o) => (
                <li key={o} className="flex items-start gap-2 rounded-xl bg-brand-soft/60 px-3 py-2 text-sm text-brand-strong">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" /> {o}
                </li>
              ))}
            </ul>
          </section>

          {/* abordagem */}
          <section>
            <h3 className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Sugestão de abordagem</h3>
            {!sugestao ? (
              <div className="rounded-xl border border-dashed border-line p-4 text-center">
                <p className="text-sm text-muted">A IA olha os dados desta empresa e escreve a primeira mensagem para você.</p>
                <Button variant="secondary" className="mt-3" onClick={gerar} disabled={gerando}>
                  {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {gerando ? "Escrevendo..." : "Gerar abordagem"}
                </Button>
                {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm">{sugestao.diagnostico}</p>
                <div className="rounded-xl bg-[#dcf8c6] p-3 text-sm whitespace-pre-line text-[#111b21] shadow-sm">{sugestao.mensagem}</div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={copiar}>
                    {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiado ? "Copiado" : "Copiar"}
                  </Button>
                  {e.whatsapp && (
                    <a
                      href={`https://wa.me/${e.whatsapp}?text=${encodeURIComponent(sugestao.mensagem)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-bg"
                    >
                      <MessageCircle className="h-4 w-4" /> Abrir no meu WhatsApp
                    </a>
                  )}
                  <Button variant="ghost" onClick={gerar} disabled={gerando}>
                    {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    Outra
                  </Button>
                </div>
                {sugestao.modo === "demonstracao" && (
                  <p className="text-xs text-muted">Modo demonstração: texto montado por modelo. Com a chave da IA, fica personalizado.</p>
                )}
              </div>
            )}
          </section>
        </div>

        {/* ações */}
        <footer className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {e.saved ? (
            <Link href="/quadro" className="flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-soft font-semibold text-brand-strong">
              <Check className="h-4 w-4" /> Já está no quadro · Abrir quadro
            </Link>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => adicionar(true)} disabled={!!adicionando || !e.whatsapp}>
                {adicionando === "fila" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
                Quadro + fila
              </Button>
              <Button onClick={() => adicionar(false)} disabled={!!adicionando}>
                {adicionando === "quadro" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Pôr no quadro
              </Button>
            </div>
          )}
        </footer>
      </aside>
    </div>
  );
}

function Linha({
  icone,
  rotulo,
  valor,
  tom,
  link,
  pontos,
  copiar,
}: {
  icone: React.ReactNode;
  rotulo: string;
  valor: string;
  tom: "bom" | "ruim" | "neutro";
  link?: string | null;
  pontos?: number;
  /** Texto copiado ao clicar no botão de copiar (ex.: link do Google Maps). */
  copiar?: string;
}) {
  // "bom" aqui = bom para você vender (ex.: não ter site).
  const cor = tom === "bom" ? "text-brand-strong" : tom === "ruim" ? "text-danger" : "text-ink";
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <span className="text-muted">{icone}</span>
      <dt className="min-w-0 flex-1 text-muted">{rotulo}</dt>
      <dd className={`text-right font-semibold ${cor}`}>
        {link ? (
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
            {valor} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          valor
        )}
      </dd>
      {copiar && <BotaoCopiar texto={copiar} />}
      {pontos !== undefined && (
        <span className="w-10 text-right text-xs text-muted tabular-nums" title="Pontos na nota">
          +{Math.round(pontos)}
        </span>
      )}
    </div>
  );
}

/** Link do Google Maps da empresa; sem link salvo, monta uma busca pelo nome e endereço. */
function linkMaps(e: Empresa): string {
  return (
    e.maps_url ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.name} ${e.address ?? ""}`.trim())}`
  );
}

/** Botão pequeno que copia um texto e mostra "Copiado" por 2 segundos. */
function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      // Navegador sem permissão de área de transferência: copia do jeito antigo.
      const campo = document.createElement("textarea");
      campo.value = texto;
      document.body.appendChild(campo);
      campo.select();
      document.execCommand("copy");
      campo.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }
  return (
    <button
      type="button"
      onClick={copiar}
      title="Copiar link"
      aria-label={copiado ? "Link copiado" : "Copiar link"}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
        copiado ? "border-brand bg-brand-soft text-brand-strong" : "border-line text-muted hover:border-black/20 hover:text-ink"
      }`}
    >
      {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copiado ? "Copiado" : "Copiar"}
    </button>
  );
}
