"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Flame, X } from "lucide-react";
import type { Aviso } from "@/lib/types";

/**
 * Enquanto o painel estiver aberto, confere a cada 15s se chegou aviso novo de cliente querendo
 * fechar. Mostra um cartão no canto da tela e, se você permitiu, uma notificação do navegador.
 */
export function AvisoToast() {
  const router = useRouter();
  const [abertos, setAbertos] = useState<Aviso[]>([]);
  /** Avisos que já existiam quando o painel abriu não aparecem de novo. */
  const vistos = useRef<Set<string> | null>(null);

  useEffect(() => {
    let vivo = true;
    const load = () =>
      fetch("/api/avisos")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { avisos: Aviso[] } | null) => {
          if (!vivo || !d) return;
          if (!vistos.current) {
            vistos.current = new Set(d.avisos.map((a) => a.id));
            return;
          }
          const novos = d.avisos.filter((a) => !vistos.current!.has(a.id));
          if (!novos.length) return;
          novos.forEach((a) => vistos.current!.add(a.id));
          setAbertos((atual) => [...novos, ...atual].slice(0, 3));
          for (const a of novos) notificar(a, (url) => router.push(url));
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [router]);

  if (!abertos.length) return null;
  const fechar = (id: string) => setAbertos((a) => a.filter((x) => x.id !== id));

  return (
    <div
      className="fixed inset-x-3 bottom-20 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
      role="status"
      aria-live="polite"
    >
      {abertos.map((a) => (
        <div
          key={a.id}
          className="aviso-entra flex gap-3 rounded-2xl border border-[#f5c46b] bg-white p-4 shadow-[0_12px_40px_rgba(15,92,56,.25)]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff1cc] text-[#c26a00]">
            <Flame className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{a.teste ? "Aviso de teste" : "Cliente quer fechar!"}</p>
            <p className="truncate text-sm font-semibold text-brand-strong">{a.negocio}</p>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted">{a.resumo}</p>
            {a.lead_id && (
              <Link
                href={`/conversas?lead=${a.lead_id}`}
                onClick={() => fechar(a.id)}
                className="mt-2 inline-flex h-9 items-center rounded-xl bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-strong"
              >
                Abrir conversa
              </Link>
            )}
          </div>
          <button
            onClick={() => fechar(a.id)}
            className="-mt-1 -mr-1 h-8 w-8 shrink-0 rounded-lg text-muted hover:bg-bg hover:text-ink"
            aria-label="Fechar aviso"
          >
            <X className="mx-auto h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

function notificar(a: Aviso, abrir: (url: string) => void) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(a.teste ? "Aviso de teste" : `🔥 ${a.negocio} quer fechar!`, {
      body: a.resumo,
      tag: a.id,
      icon: "/favicon.ico",
    });
    n.onclick = () => {
      window.focus();
      if (a.lead_id) abrir(`/conversas?lead=${a.lead_id}`);
      n.close();
    };
  } catch {
    // alguns celulares não deixam criar notificação fora de um service worker
  }
}
