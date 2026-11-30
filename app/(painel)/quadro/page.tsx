"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Clock, Loader2, MessageCircle, Phone, Repeat, Search, Send, UserPlus } from "lucide-react";
import { Badge, Button, Notice, PageHeader } from "@/components/ui";
import { LeadDrawer } from "@/components/LeadDrawer";
import { NovoCliente } from "@/components/NovoCliente";
import { QuadroSkeleton } from "@/components/Skeleton";
import { useConfig } from "@/lib/useConfig";
import { SITE_INFO, STATUSES, STATUS_INFO, type Lead, type LeadStatus } from "@/lib/types";

const COLUMN_ACCENT: Record<LeadStatus, string> = {
  novo: "bg-black/30",
  abordado: "bg-info",
  respondeu: "bg-amber-500",
  interessado: "bg-brand",
  fechado: "bg-brand-strong",
  descartado: "bg-danger/60",
};

export interface Uso {
  usadas: number;
  limite: number;
  restantes: number;
  modo: "meta" | "simulador";
}

interface Agenda {
  situacao: "desligado" | "fila_vazia" | "fora_do_horario" | "limite_do_dia" | "aguardando" | "enviando";
  fila: number;
  proxima: string | null;
}

const horaCurta = (iso: string) => {
  // Os horários do agendamento são de Brasília.
  const tz = { timeZone: "America/Sao_Paulo" } as const;
  const d = new Date(iso);
  const hoje = new Date().toLocaleDateString("pt-BR", tz) === d.toLocaleDateString("pt-BR", tz);
  const h = d.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" });
  return hoje ? `às ${h}` : `${d.toLocaleDateString("pt-BR", { ...tz, weekday: "short" }).replace(".", "")} às ${h}`;
};

function textoAgenda(a: Agenda) {
  switch (a.situacao) {
    case "desligado":
      return "Abordagens automáticas desligadas";
    case "fila_vazia":
      return "Automático ligado: fila vazia";
    case "fora_do_horario":
      return `${a.fila} na fila · volta ${a.proxima ? horaCurta(a.proxima) : "no próximo horário"}`;
    case "limite_do_dia":
      return `${a.fila} na fila · limite de hoje atingido`;
    default:
      return `${a.fila} na fila · próxima ${a.proxima ? horaCurta(a.proxima) : "agora"}`;
  }
}

export interface ResultadoAbordagem {
  enviados: number;
  pulados: { nome: string; motivo: string }[];
}

export default function Quadro() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [uso, setUso] = useState<Uso | null>(null);
  const [resultado, setResultado] = useState<ResultadoAbordagem | null>(null);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [novoCliente, setNovoCliente] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const load = useCallback(() => {
    fetch("/api/leads")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setLeads(data.leads);
      })
      .catch((e: Error) => setError(e.message));
    fetch("/api/whatsapp/uso")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setUso(d))
      .catch(() => {});
    fetch("/api/agenda")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setAgenda(d))
      .catch(() => {});
  }, []);

  /** Coloca ou tira da fila de abordagens automáticas. */
  const fila = useCallback(
    async (ids: string[], naFila: boolean) => {
      setLeads((ls) => ls?.map((l) => (ids.includes(l.id) ? { ...l, na_fila_em: naFila ? new Date().toISOString() : null } : l)) ?? null);
      await fetch("/api/agenda/fila", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, naFila }),
      });
      load();
    },
    [load],
  );

  useEffect(() => {
    load();
    // Respostas de clientes movem os cards sozinhas; recarrega de tempos em tempos.
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  const abordar = useCallback(
    async (ids: string[]) => {
      setError("");
      setResultado(null);
      const res = await fetch("/api/leads/abordar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error);
      else setResultado(data);
      load();
    },
    [load],
  );

  const patch = useCallback(async (id: string, changes: Partial<Pick<Lead, "status" | "notes" | "phone" | "deal_value" | "valor_mensal" | "plano" | "pagamento">>) => {
    let previous: Lead[] | null = null;
    setLeads((ls) => {
      previous = ls;
      return ls?.map((l) => (l.id === id ? { ...l, ...changes, updated_at: new Date().toISOString() } : l)) ?? null;
    });
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
    if (!res.ok) {
      setLeads(previous);
      setError("Não consegui salvar a mudança. Tente de novo.");
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLeads((ls) => ls?.filter((l) => l.id !== id) ?? null);
      setOpenId(null);
    } else setError("Não consegui remover. Tente de novo.");
  }, []);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return leads ?? [];
    return (leads ?? []).filter((l) => `${l.name} ${l.niche} ${l.city}`.toLowerCase().includes(q));
  }, [leads, filter]);

  function onDragEnd(e: DragEndEvent) {
    setDragId(null);
    const to = e.over?.id as LeadStatus | undefined;
    const lead = leads?.find((l) => l.id === e.active.id);
    if (to && lead && lead.status !== to) {
      patch(lead.id, { status: to });
      if (to === "fechado") setOpenId(lead.id); // já abre para você anotar o valor do contrato
    }
  }

  const open = leads?.find((l) => l.id === openId) ?? null;
  const dragging = leads?.find((l) => l.id === dragId) ?? null;
  const active = (leads ?? []).filter((l) => l.status !== "descartado" && l.status !== "fechado").length;

  return (
    <div>
      <PageHeader
        title="Quadro"
        subtitle={
          leads?.length
            ? `${active} em andamento. Arraste o card para outra coluna, ou toque nele para ver detalhes e mudar a etapa.`
            : "Cada negócio que você adicionar aparece aqui."
        }
      >
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        {!!leads?.length && (
          <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Procurar no quadro"
              aria-label="Procurar no quadro"
              className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-sm outline-none focus:border-brand"
            />
          </div>
        )}
          <Button onClick={() => setNovoCliente(true)} className="shrink-0">
            <UserPlus className="h-4 w-4" /> Adicionar cliente
          </Button>
        </div>
      </PageHeader>

      {uso && !!leads?.length && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5">
            <Send className="h-4 w-4 text-brand" />
            Hoje: <strong>{uso.usadas}</strong> de {uso.limite} abordagens
          </span>
          {agenda && (
            <Link
              href={agenda.situacao === "desligado" ? "/configuracoes" : "/inicio"}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
                agenda.situacao === "desligado" ? "border-line bg-surface text-muted" : "border-brand/30 bg-brand-soft text-brand-strong"
              }`}
            >
              <Clock className="h-4 w-4" />
              {textoAgenda(agenda)}
            </Link>
          )}
          {uso.modo === "simulador" && (
            <span className="rounded-full bg-warn-soft px-3 py-1.5 text-warn">
              Modo simulador: nenhuma mensagem sai de verdade
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="mb-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}

      {resultado && (
        <div className="mb-4">
          <Notice tone="blue">
            {resultado.enviados > 0 ? (
              <>
                {resultado.enviados} {resultado.enviados === 1 ? "mensagem enviada" : "mensagens enviadas"}.{" "}
                <Link href="/conversas" className="font-semibold underline">
                  Ver conversas
                </Link>
              </>
            ) : (
              "Nenhuma mensagem enviada."
            )}
            {resultado.pulados.length > 0 && (
              <span className="mt-1 block">
                Pulei {resultado.pulados.length}:{" "}
                {resultado.pulados
                  .slice(0, 4)
                  .map((p) => `${p.nome} (${p.motivo})`)
                  .join(", ")}
                {resultado.pulados.length > 4 ? "..." : ""}
              </span>
            )}
          </Notice>
        </div>
      )}

      {novoCliente && (
        <NovoCliente
          onClose={() => setNovoCliente(false)}
          onCriado={(lead) => {
            setNovoCliente(false);
            setLeads((ls) => [...(ls ?? []), lead]);
            setOpenId(lead.id); // já abre o card para você ver e abordar
            load();
          }}
          onAbrirExistente={(id) => {
            setNovoCliente(false);
            setFilter("");
            setOpenId(id);
          }}
        />
      )}

      {leads === null && !error && <QuadroSkeleton />}

      {leads?.length === 0 && (
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-lg font-semibold">Seu quadro está vazio</p>
          <p className="mt-1 text-muted">Comece buscando negócios sem site na sua região, ou cadastre alguém que você já conhece.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/buscar">
              <Button size="lg">
                <Search className="h-5 w-5" /> Buscar clientes
              </Button>
            </Link>
            <Button size="lg" variant="secondary" onClick={() => setNovoCliente(true)}>
              <UserPlus className="h-5 w-5" /> Adicionar na mão
            </Button>
          </div>
        </div>
      )}

      {!!leads?.length && (
        <DndContext
          sensors={sensors}
          onDragStart={(e) => setDragId(String(e.active.id))}
          onDragCancel={() => setDragId(null)}
          onDragEnd={onDragEnd}
        >
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
            {STATUSES.map((s) => (
              <Column
                key={s}
                status={s}
                leads={shown.filter((l) => l.status === s)}
                onOpen={setOpenId}
                dragId={dragId}
                onAbordarTodos={s === "novo" ? abordar : undefined}
                onFila={s === "novo" ? fila : undefined}
                restantes={uso?.restantes ?? 0}
              />
            ))}
          </div>
          <DragOverlay>{dragging ? <Card lead={dragging} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      {open && (
        <LeadDrawer
          lead={open}
          onClose={() => setOpenId(null)}
          onStatus={(status) => patch(open.id, { status })}
          onNotes={(notes) => patch(open.id, { notes })}
          onFechamento={(changes) => patch(open.id, changes)}
          onPhone={async (phone) => {
            await patch(open.id, { phone });
            load(); // recalcula WhatsApp e celular/fixo no servidor
          }}
          onDelete={() => remove(open.id)}
          onAbordar={() => abordar([open.id])}
          onFila={(v) => fila([open.id], v)}
          restantes={uso?.restantes ?? 0}
        />
      )}
    </div>
  );
}

function Column({
  status,
  leads,
  onOpen,
  dragId,
  onAbordarTodos,
  onFila,
  restantes,
}: {
  status: LeadStatus;
  leads: Lead[];
  onOpen: (id: string) => void;
  dragId: string | null;
  onAbordarTodos?: (ids: string[]) => Promise<void>;
  onFila?: (ids: string[], naFila: boolean) => Promise<void>;
  restantes: number;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const info = STATUS_INFO[status];
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // Celulares primeiro: fixo tem menos chance de ter WhatsApp.
  const prontos = leads
    .filter((l) => l.whatsapp && !l.opted_out)
    .sort((a, b) => Number(b.is_mobile) - Number(a.is_mobile));
  const vaiEnviar = Math.min(prontos.length, restantes);
  const foraDaFila = prontos.filter((l) => !l.na_fila_em);
  const naFila = prontos.filter((l) => l.na_fila_em);
  return (
    <section
      ref={setNodeRef}
      className={`flex w-72 shrink-0 snap-start flex-col rounded-2xl p-3 transition-colors ${
        isOver ? "bg-brand-soft ring-2 ring-brand/40" : dragId ? "bg-[#dcede3]" : "bg-[#e6f1ea]"
      }`}
    >
      <header className="mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${COLUMN_ACCENT[status]}`} />
          <h2 className="font-semibold">{info.label}</h2>
          <span className="ml-auto rounded-full bg-surface px-2 text-xs font-semibold text-muted">{leads.length}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted">{info.hint}</p>
        {onAbordarTodos && prontos.length > 0 && (
          <div className="mt-3">
            {!confirmar ? (
              <Button className="w-full" onClick={() => setConfirmar(true)} disabled={restantes === 0}>
                <Send className="h-4 w-4" />
                {restantes === 0 ? "Limite de hoje atingido" : `Abordar ${vaiEnviar} pelo WhatsApp`}
              </Button>
            ) : (
              <div className="rounded-xl bg-surface p-3 text-sm shadow-sm">
                <p>
                  Enviar a primeira mensagem para <strong>{vaiEnviar}</strong>{" "}
                  {vaiEnviar === 1 ? "negócio" : "negócios"}?
                </p>
                <div className="mt-2 flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setConfirmar(false)}>
                    Cancelar
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={enviando}
                    onClick={async () => {
                      setEnviando(true);
                      await onAbordarTodos(prontos.slice(0, vaiEnviar).map((l) => l.id));
                      setEnviando(false);
                      setConfirmar(false);
                    }}
                  >
                    {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
        {onFila && prontos.length > 0 && !confirmar && (
          <div className="mt-2 flex flex-col gap-1">
            {foraDaFila.length > 0 && (
              <Button variant="secondary" className="w-full" onClick={() => onFila(foraDaFila.map((l) => l.id), true)}>
                <Clock className="h-4 w-4" /> Colocar {foraDaFila.length} na fila automática
              </Button>
            )}
            {naFila.length > 0 && (
              <button
                onClick={() => onFila(naFila.map((l) => l.id), false)}
                className="text-xs text-muted underline hover:text-ink"
              >
                Tirar {naFila.length} da fila
              </button>
            )}
          </div>
        )}
      </header>
      <div className="flex min-h-24 flex-col gap-2">
        {leads.map((l) => (
          <DraggableCard key={l.id} lead={l} onOpen={() => onOpen(l.id)} />
        ))}
        {leads.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-black/10 p-4 text-center text-xs text-muted">
            Arraste um card para cá
          </div>
        )}
      </div>
    </section>
  );
}

function DraggableCard({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
      className={`touch-manipulation ${isDragging ? "opacity-30" : ""}`}
    >
      <Card lead={lead} />
    </div>
  );
}

/** "Follow-up em 2 dias", "Follow-up hoje" ou "1 follow-up enviado", para quem foi abordado e não respondeu. */
function textoFollowup(lead: Lead, ativo: boolean, dias: number, max: number): string | null {
  if (lead.status !== "abordado" || lead.last_inbound_at || lead.opted_out) return null;
  const feitos = lead.followups ?? 0;
  if (!ativo || feitos >= max) return feitos ? `${feitos} follow-up${feitos > 1 ? "s" : ""} enviado${feitos > 1 ? "s" : ""}` : null;
  const base = lead.ultimo_followup_em ?? lead.last_message_at;
  if (!base) return null;
  const falta = Math.ceil((new Date(base).getTime() + dias * 86_400_000 - Date.now()) / 86_400_000);
  return falta <= 0 ? "Follow-up hoje" : `Follow-up em ${falta} dia${falta > 1 ? "s" : ""}`;
}

function Card({ lead, overlay }: { lead: Lead; overlay?: boolean }) {
  const config = useConfig();
  const followup = textoFollowup(lead, config.followup_ativo, config.followup_dias, config.followup_max);
  return (
    <article
      className={`cursor-grab rounded-xl border border-line bg-surface p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing ${
        overlay ? "rotate-2 shadow-xl" : ""
      }`}
    >
      <p className="font-semibold leading-snug">{lead.name}</p>
      <p className="mt-0.5 text-xs text-muted">
        {lead.niche} · {lead.city}
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Badge tone={lead.site_status === "tem_site" ? "gray" : lead.site_status === "sem_site" ? "green" : "amber"}>
          {SITE_INFO[lead.site_status].label}
        </Badge>
        {lead.phone && (
          <Badge tone={lead.is_mobile ? "green" : "gray"}>
            <Phone className="h-3 w-3" /> {lead.is_mobile ? "Celular" : "Fixo"}
          </Badge>
        )}
        {lead.unread > 0 && (
          <Badge tone="red">
            <MessageCircle className="h-3 w-3" /> Mensagem nova
          </Badge>
        )}
        {lead.na_fila_em && lead.status === "novo" && (
          <Badge tone="blue">
            <Clock className="h-3 w-3" /> Na fila
          </Badge>
        )}
        {followup && (
          <Badge tone="gray">
            <Repeat className="h-3 w-3" /> {followup}
          </Badge>
        )}
        {lead.opted_out && <Badge tone="red">Não quer contato</Badge>}
        {lead.notes && <Badge tone="blue">Tem anotação</Badge>}
      </div>
    </article>
  );
}
