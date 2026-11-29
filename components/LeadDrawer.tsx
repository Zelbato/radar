"use client";

import { useEffect, useState } from "react";
import { ExternalLink, MapPin, MessageCircle, Phone, Star, Trash2, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { primeiraMensagem } from "@/lib/config";
import { SITE_INFO, STATUSES, STATUS_INFO, type Lead, type LeadStatus } from "@/lib/types";

export function LeadDrawer({
  lead,
  onClose,
  onStatus,
  onNotes,
  onDelete,
}: {
  lead: Lead;
  onClose: () => void;
  onStatus: (s: LeadStatus) => void;
  onNotes: (n: string) => void;
  onDelete: () => void;
}) {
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

  const waLink = lead.whatsapp
    ? `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(primeiraMensagem(lead.name, lead.niche))}`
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
            {waLink ? (
              <a href={waLink} target="_blank" rel="noreferrer">
                <Button size="lg" className="w-full">
                  <MessageCircle className="h-5 w-5" /> Chamar no WhatsApp
                </Button>
              </a>
            ) : (
              <p className="rounded-xl bg-bg p-3 text-sm text-muted">Sem telefone para WhatsApp.</p>
            )}
            {waLink && (
              <p className="text-xs text-muted">
                Abre o WhatsApp com uma primeira mensagem pronta. {!lead.is_mobile && "Atenção: este número parece fixo e pode não ter WhatsApp."}
              </p>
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
            {lead.phone && (
              <a href={`tel:${lead.phone.replace(/\D/g, "")}`} className="flex items-center gap-2 rounded-lg py-1 hover:text-brand">
                <Phone className="h-4 w-4 text-muted" /> {lead.phone} {lead.is_mobile ? "(celular)" : "(fixo)"}
              </a>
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
