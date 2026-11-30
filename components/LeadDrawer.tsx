"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, ExternalLink, Loader2, MapPin, MessageCircle, Phone, Send, Star, Trash2, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { FORMAS_PAGAMENTO, preencher, reais, type FormaPagamento } from "@/lib/config";
import { useConfig } from "@/lib/useConfig";
import { SITE_INFO, STATUSES, STATUS_INFO, type Lead, type LeadStatus } from "@/lib/types";

export function LeadDrawer({
  lead,
  onClose,
  onStatus,
  onNotes,
  onPhone,
  onFechamento,
  onDelete,
  onAbordar,
  onFila,
  restantes,
}: {
  lead: Lead;
  onClose: () => void;
  onStatus: (s: LeadStatus) => void;
  onNotes: (n: string) => void;
  onPhone: (p: string) => void;
  onFechamento: (changes: Partial<Pick<Lead, "deal_value" | "valor_mensal" | "plano" | "pagamento">>) => void;
  onDelete: () => void;
  onAbordar: () => Promise<void>;
  onFila: (naFila: boolean) => void;
  restantes: number;
}) {
  const [abordando, setAbordando] = useState(false);
  const [editPhone, setEditPhone] = useState(false);
  const [phone, setPhone] = useState(lead.phone ?? "");
  const [notes, setNotes] = useState(lead.notes);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    setNotes(lead.notes);
    setConfirmDelete(false);
  }, [lead.id, lead.notes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function saveNotes() {
    if (notes !== lead.notes) {
      onNotes(notes);
      setSavedAt(Date.now());
    }
  }

  const config = useConfig();
  const waLink = lead.whatsapp
    ? `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(preencher(config.mensagem_manual, config, lead))}`
    : null;
  const mapsLink =
    lead.maps_url ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lead.name} ${lead.address ?? lead.city}`)}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={lead.name}>
      <button className="absolute inset-0 bg-black/30" onClick={onClose} aria-label="Fechar" />
      <aside className="relative flex h-full w-full max-w-md flex-col overflow-y-auto bg-surface shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-line bg-surface px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-snug">{lead.name}</h2>
            <p className="text-sm text-muted">
              {lead.niche} · {lead.city}
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Fechar" className="!h-9 !w-9 !p-0">
            <X className="h-5 w-5" />
          </Button>
        </header>

        <div className="flex-1 space-y-6 px-5 py-5">
          <div className="grid gap-2">
            {lead.opted_out ? (
              <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
                Este contato pediu para não receber mensagens. O painel não vai mais enviar nada para ele.
              </p>
            ) : lead.status === "novo" && lead.whatsapp ? (
              <>
                <Button
                  size="lg"
                  className="w-full"
                  disabled={abordando || restantes === 0}
                  onClick={async () => {
                    setAbordando(true);
                    await onAbordar();
                    setAbordando(false);
                  }}
                >
                  {abordando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                  {restantes === 0 ? "Limite de hoje atingido" : "Abordar pelo WhatsApp"}
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => onFila(!lead.na_fila_em)}>
                  <Clock className="h-4 w-4" />
                  {lead.na_fila_em ? "Tirar da fila automática" : "Colocar na fila automática"}
                </Button>
                <p className="text-xs text-muted">
                  Abordar envia a primeira mensagem agora. Na fila, ela sai sozinha no horário que você definiu em
                  Configurações.
                  {!lead.is_mobile && " Atenção: este número parece fixo e pode não ter WhatsApp."}
                </p>
              </>
            ) : !lead.whatsapp ? (
              <p className="rounded-xl bg-bg p-3 text-sm text-muted">Sem telefone para WhatsApp.</p>
            ) : null}

            {lead.last_message_at && (
              <Link href={`/conversas?lead=${lead.id}`}>
                <Button size="lg" variant={lead.status === "novo" ? "secondary" : "primary"} className="w-full">
                  <MessageCircle className="h-5 w-5" /> Ver conversa
                  {lead.unread > 0 && (
                    <span className="rounded-full bg-danger px-1.5 text-xs text-white">{lead.unread}</span>
                  )}
                </Button>
              </Link>
            )}

            {waLink && !lead.opted_out && (
              <a href={waLink} target="_blank" rel="noreferrer" className="text-center text-xs text-muted underline hover:text-ink">
                Ou abrir no meu WhatsApp e mandar na mão
              </a>
            )}
          </div>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Em que etapa está?</h3>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => onStatus(s)}
                  aria-pressed={lead.status === s}
                  className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                    lead.status === s ? "border-brand bg-brand-soft font-semibold text-brand-strong" : "border-line hover:border-black/20"
                  }`}
                >
                  {STATUS_INFO[s].label}
                </button>
              ))}
            </div>
          </section>

          {lead.status === "fechado" && <Fechamento lead={lead} onChange={onFechamento} />}

          <section className="space-y-2 text-sm">
            <h3 className="font-semibold">Informações</h3>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={lead.site_status === "sem_site" ? "green" : lead.site_status === "so_rede_social" ? "amber" : "gray"}>
                {SITE_INFO[lead.site_status].label}
              </Badge>
              {lead.rating != null && (
                <Badge>
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {lead.rating.toFixed(1)} ({lead.reviews} avaliações)
                </Badge>
              )}
            </div>
            {editPhone ? (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  onPhone(phone);
                  setEditPhone(false);
                }}
              >
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                  placeholder="(11) 98765-4321"
                  aria-label="Telefone"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 outline-none focus:border-brand"
                />
                <Button type="submit">Salvar</Button>
              </form>
            ) : (
              <div className="flex items-center gap-2 py-1">
                <Phone className="h-4 w-4 text-muted" />
                {lead.phone ? (
                  <a href={`tel:${lead.phone.replace(/\D/g, "")}`} className="hover:text-brand">
                    {lead.phone} {lead.is_mobile ? "(celular)" : "(fixo)"}
                  </a>
                ) : (
                  <span className="text-muted">Sem telefone</span>
                )}
                <button onClick={() => setEditPhone(true)} className="ml-auto text-xs text-muted underline hover:text-ink">
                  Editar
                </button>
              </div>
            )}
            {lead.address && (
              <a href={mapsLink} target="_blank" rel="noreferrer" className="flex items-start gap-2 rounded-lg py-1 hover:text-brand">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> {lead.address}
              </a>
            )}
            {lead.website && (
              <a href={lead.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg py-1 break-all hover:text-brand">
                <ExternalLink className="h-4 w-4 shrink-0 text-muted" /> {lead.website}
              </a>
            )}
          </section>

          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold">Anotações</h3>
              {savedAt && notes === lead.notes && <span className="text-xs text-brand">Salvo</span>}
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={saveNotes}
              rows={5}
              placeholder="Ex: falei com o dono, pediu para chamar depois das 15h."
              className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
            <p className="mt-1 text-xs text-muted">Salva sozinho quando você clica fora.</p>
          </section>
        </div>

        <footer className="border-t border-line px-5 py-4">
          {confirmDelete ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">Remover do quadro?</span>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Cancelar
                </Button>
                <Button variant="danger" className="!bg-danger !text-white" onClick={onDelete}>
                  Remover
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Remover do quadro
            </Button>
          )}
        </footer>
      </aside>
    </div>
  );
}

/** Converte "1.990,50" ou "1990.5" em número. Vazio = null; inválido = undefined. */
function lerReais(texto: string): number | null | undefined {
  const limpo = texto.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!limpo) return null;
  const v = Number(limpo);
  return Number.isFinite(v) ? v : undefined;
}

/** Como o contrato fechou: plano, forma de pagamento, valor pago agora e quanto entra por mês. */
function Fechamento({
  lead,
  onChange,
}: {
  lead: Lead;
  onChange: (changes: Partial<Pick<Lead, "deal_value" | "valor_mensal" | "plano" | "pagamento">>) => void;
}) {
  const config = useConfig();
  const [valor, setValor] = useState(lead.deal_value != null ? String(lead.deal_value) : "");
  const [mensal, setMensal] = useState(lead.valor_mensal != null ? String(lead.valor_mensal) : "");

  useEffect(() => {
    setValor(lead.deal_value != null ? String(lead.deal_value) : "");
    setMensal(lead.valor_mensal != null ? String(lead.valor_mensal) : "");
  }, [lead.id, lead.deal_value, lead.valor_mensal]);

  /** Escolheu plano ou forma: preenche os valores da tabela (dá para mudar depois). */
  function escolher(planoId: string | null, forma: FormaPagamento | null) {
    const plano = config.planos.find((p) => p.id === planoId);
    const changes: Parameters<typeof onChange>[0] = { plano: planoId, pagamento: forma };
    if (plano && forma) {
      changes.deal_value = forma === "assinatura" ? plano.entrada : plano.inteiro;
      changes.valor_mensal = forma === "assinatura" ? plano.mensal : forma === "inteiro_manutencao" ? plano.manutencao : null;
    }
    onChange(changes);
  }

  function salvar(campo: "deal_value" | "valor_mensal", texto: string) {
    const v = lerReais(texto);
    if (v === undefined || v === lead[campo]) return;
    onChange({ [campo]: v });
  }

  const rotuloValor = lead.pagamento === "assinatura" ? "Taxa de entrada" : "Valor pago";
  const rotuloMensal = lead.pagamento === "inteiro_manutencao" ? "Manutenção por mês" : "Mensalidade";
  const chip = (ativo: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
      ativo ? "border-brand bg-surface text-brand-strong ring-1 ring-brand" : "border-line bg-surface hover:border-brand"
    }`;

  return (
    <section className="space-y-4 rounded-xl border border-brand/30 bg-brand-soft p-4">
      <div>
        <p className="mb-2 text-sm font-semibold text-brand-strong">O que fechou</p>
        <div className="flex flex-wrap gap-1.5">
          {config.planos.map((p) => (
            <button key={p.id} type="button" aria-pressed={lead.plano === p.id} onClick={() => escolher(p.id, lead.pagamento)} className={chip(lead.plano === p.id)}>
              {p.nome}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-brand-strong">Como vai pagar</p>
        <div className="flex flex-wrap gap-1.5">
          {FORMAS_PAGAMENTO.map((f) => (
            <button key={f.valor} type="button" aria-pressed={lead.pagamento === f.valor} onClick={() => escolher(lead.plano, f.valor)} className={chip(lead.pagamento === f.valor)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid gap-3 ${lead.pagamento === "inteiro" ? "" : "grid-cols-2"}`}>
        <CampoReais id="valor-contrato" rotulo={rotuloValor} valor={valor} setValor={setValor} onSalvar={(t) => salvar("deal_value", t)} />
        {lead.pagamento !== "inteiro" && (
          <CampoReais id="valor-mensal" rotulo={rotuloMensal} valor={mensal} setValor={setMensal} onSalvar={(t) => salvar("valor_mensal", t)} sufixo="/mês" />
        )}
      </div>
      <p className="text-xs text-brand-strong/80">
        {lead.pagamento === "assinatura" && lead.valor_mensal
          ? `A entrada conta no faturamento do mês e os ${reais(lead.valor_mensal)} entram na renda mensal da tela Início.`
          : "Os valores entram na tela Início: o pago agora no faturamento do mês, o mensal na renda mensal."}
      </p>
    </section>
  );
}

function CampoReais({
  id,
  rotulo,
  valor,
  setValor,
  onSalvar,
  sufixo,
}: {
  id: string;
  rotulo: string;
  valor: string;
  setValor: (v: string) => void;
  onSalvar: (v: string) => void;
  sufixo?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-xs font-semibold text-brand-strong">
        {rotulo}
      </label>
      <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 focus-within:border-brand">
        <span className="text-sm font-semibold text-muted">R$</span>
        <input
          id={id}
          inputMode="decimal"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onBlur={(e) => onSalvar(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          placeholder="0"
          className="h-11 min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
        />
        {sufixo && <span className="text-xs text-muted">{sufixo}</span>}
      </div>
    </div>
  );
}
