"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Clock, Loader2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui";
import type { Lead, SiteStatus } from "@/lib/types";
import { NICHOS as TODOS_NICHOS } from "@/lib/nichos";

const NICHOS = TODOS_NICHOS.map((n) => n.nome);
const ORIGENS = ["Indicação", "Instagram", "Passei na frente", "Outro"];
const SITES: { valor: SiteStatus; label: string }[] = [
  { valor: "sem_site", label: "Não tem site" },
  { valor: "so_rede_social", label: "Só Instagram/Facebook" },
  { valor: "tem_site", label: "Já tem site" },
];

const INPUT =
  "h-11 w-full rounded-xl border border-line bg-bg px-3 outline-none transition-colors focus:border-brand focus:bg-surface";

/** Janela "Novo cliente": cadastra na mão quem não veio da busca do Google. */
export function NovoCliente({
  onClose,
  onCriado,
  onAbrirExistente,
}: {
  onClose: () => void;
  onCriado: (lead: Lead) => void;
  onAbrirExistente: (id: string) => void;
}) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [nicho, setNicho] = useState("");
  const [cidade, setCidade] = useState("");
  const [site, setSite] = useState<SiteStatus>("sem_site");
  const [link, setLink] = useState("");
  const [origem, setOrigem] = useState("Indicação");
  const [observacao, setObservacao] = useState("");
  const [naFila, setNaFila] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [repetido, setRepetido] = useState<{ id: string; name: string } | null>(null);
  const primeiro = useRef<HTMLInputElement>(null);

  useEffect(() => {
    primeiro.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro("");
    setRepetido(null);
    try {
      const r = await fetch("/api/leads/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, whatsapp, nicho, cidade, site, link, origem, observacao, naFila }),
      });
      const d = await r.json();
      if (!r.ok) {
        setErro(d.error || "Não consegui salvar.");
        if (d.repetido) setRepetido(d.repetido);
        return;
      }
      onCriado(d.lead);
    } catch {
      setErro("Não consegui salvar. Confira sua internet e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  const pronto = nome.trim() && whatsapp.replace(/\D/g, "").length >= 10;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Novo cliente">
      <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="Fechar" tabIndex={-1} />
      <form
        onSubmit={salvar}
        className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:max-w-lg sm:rounded-3xl"
      >
        <header className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <UserPlus className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Novo cliente</h2>
            <p className="text-sm text-muted">Alguém de indicação, do Instagram ou que você conheceu.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-muted hover:bg-bg hover:text-ink" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid gap-4 overflow-y-auto px-5 py-5">
          <Campo rotulo="Nome do negócio" obrigatorio>
            <input ref={primeiro} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Pizzaria do Zé" className={INPUT} />
          </Campo>

          <Campo rotulo="WhatsApp" obrigatorio ajuda="Com DDD. É para esse número que a IA vai conversar.">
            <input
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="(11) 98765-4321"
              className={INPUT}
            />
          </Campo>

          <Campo rotulo="Tipo de negócio">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {NICHOS.map((n) => (
                <Chip key={n} ativo={nicho === n} onClick={() => setNicho(nicho === n ? "" : n)}>
                  {n}
                </Chip>
              ))}
            </div>
            <input value={nicho} onChange={(e) => setNicho(e.target.value)} placeholder="Ou escreva: açaíteria, salão..." className={INPUT} />
          </Campo>

          <Campo rotulo="Cidade">
            <input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex: Santo André, SP" className={INPUT} />
          </Campo>

          <Campo rotulo="Tem site?">
            <div className="flex flex-wrap gap-1.5">
              {SITES.map((s) => (
                <Chip key={s.valor} ativo={site === s.valor} onClick={() => setSite(s.valor)}>
                  {s.label}
                </Chip>
              ))}
            </div>
            {site !== "sem_site" && (
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder={site === "tem_site" ? "Link do site (opcional)" : "Link do Instagram (opcional)"}
                className={`${INPUT} mt-2`}
              />
            )}
          </Campo>

          <Campo rotulo="De onde veio?">
            <div className="flex flex-wrap gap-1.5">
              {ORIGENS.map((o) => (
                <Chip key={o} ativo={origem === o} onClick={() => setOrigem(o)}>
                  {o}
                </Chip>
              ))}
            </div>
          </Campo>

          <Campo rotulo="Anotação" ajuda="Só você vê. Ex: indicado pelo João, quer cardápio online.">
            <textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </Campo>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/50">
            <input type="checkbox" checked={naFila} onChange={(e) => setNaFila(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
            <span>
              <span className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-4 w-4 text-brand" /> Colocar na fila automática
              </span>
              <span className="block text-sm text-muted">O painel manda a primeira mensagem sozinho, no horário comercial.</span>
            </span>
          </label>
        </div>

        <footer className="border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {erro && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
              <span className="min-w-0 flex-1">{erro}</span>
              {repetido && (
                <button type="button" onClick={() => onAbrirExistente(repetido.id)} className="font-semibold underline">
                  Abrir {repetido.name}
                </button>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!pronto || salvando}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Adicionar ao quadro
            </Button>
          </div>
        </footer>
      </form>
    </div>
  );
}

function Campo({ rotulo, ajuda, obrigatorio, children }: { rotulo: string; ajuda?: string; obrigatorio?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold">
        {rotulo} {obrigatorio && <span className="text-danger">*</span>}
      </span>
      {children}
      {ajuda && <span className="mt-1 block text-xs text-muted">{ajuda}</span>}
    </div>
  );
}

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
        ativo ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface hover:border-brand"
      }`}
    >
      {children}
    </button>
  );
}
