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
import { Loader2, MessageCircle, Phone, Search, Send } from "lucide-react";
import { Badge, Button, Notice, PageHeader } from "@/components/ui";
import { LeadDrawer } from "@/components/LeadDrawer";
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
  }, []);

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

  const patch = useCallback(async (id: string, changes: Partial<Pick<Lead, "status" | "notes" | "phone">>) => {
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
    if (to && lead && lead.status !== to) patch(lead.id, { status: to });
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
        {!!leads?.length && (
          <div className="relative w-full sm:w-72">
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
      </PageHeader>

      {uso && !!leads?.length && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5">
            <Send className="h-4 w-4 text-brand" />
            Hoje: <strong>{uso.usadas}</strong> de {uso.limite} abordagens
          </span>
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

      {leads === null && !error && (
        <div className="flex items-center gap-2 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" /> Carregando...
        </div>
      )}

      {leads?.length === 0 && (
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-lg font-semibold">Seu quadro está vazio</p>
          <p className="mt-1 text-muted">Comece buscando negócios sem site na sua região.</p>
          <Link href="/buscar">
            <Button size="lg" className="mt-6">
              <Search className="h-5 w-5" /> Buscar clientes
            </Button>
          </Link>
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
          onPhone={async (phone) => {
            await patch(open.id, { phone });
            load(); // recalcula WhatsApp e celular/fixo no servidor
          }}
          onDelete={() => remove(open.id)}
          onAbordar={() => abordar([open.id])}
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
  restantes,
}: {
  status: LeadStatus;
  leads: Lead[];
  onOpen: (id: string) => void;
  dragId: string | null;
  onAbordarTodos?: (ids: string[]) => Promise<void>;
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
  return (
    <section
      ref={setNodeRef}
      className={`flex w-72 shrink-0 snap-start flex-col rounded-2xl p-3 transition-colors ${
        isOver ? "bg-brand-soft ring-2 ring-brand/30" : dragId ? "bg-black/[0.05]" : "bg-black/[0.035]"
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

function Card({ lead, overlay }: { lead: Lead; overlay?: boolean }) {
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
        {lead.opted_out && <Badge tone="red">Não quer contato</Badge>}
        {lead.notes && <Badge tone="blue">Tem anotação</Badge>}
      </div>
    </article>
  );
}
