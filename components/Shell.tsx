"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { KanbanSquare, MessageCircle, Search } from "lucide-react";

const NAV = [
  { href: "/buscar", label: "Buscar clientes", short: "Buscar", hint: "Ache negócios sem site", icon: Search },
  { href: "/quadro", label: "Quadro", short: "Quadro", hint: "Acompanhe cada contato", icon: KanbanSquare },
  { href: "/conversas", label: "Conversas", short: "Conversas", hint: "Mensagens do WhatsApp", icon: MessageCircle },
];

/** Quantas conversas têm mensagem nova. Atualiza a cada 15s. */
function useNaoLidas(path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    const load = () =>
      fetch("/api/conversas")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => vivo && d && setN(d.naoLidas))
        .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [path]);
  return n;
}

function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-xs leading-5 font-bold text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        {/* Radar: varredura procurando, ponto amarelo = lead encontrado */}
        <rect width="32" height="32" rx="8" fill="var(--color-brand)" />
        <circle cx="16" cy="16" r="10.5" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
        <circle cx="16" cy="16" r="5.75" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
        <path d="M16 16 L16 5.5 A10.5 10.5 0 0 1 25.09 10.75 Z" fill="#fff" fillOpacity=".22" />
        <path d="M16 16 L25.09 10.75" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="16" r="1.9" fill="#fff" />
        <circle cx="21.2" cy="22" r="4" fill="#FFD43B" fillOpacity=".3" />
        <circle cx="21.2" cy="22" r="2.3" fill="#FFD43B" />
      </svg>
      <span className="text-lg font-bold tracking-tight">Radar <span className="text-brand">Leads</span></span>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const naoLidas = useNaoLidas(path);
  return (
    <div className="min-h-dvh md:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface px-4 py-6 md:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV.map(({ href, label, hint, icon: Icon }) => {
            const active = path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                  active ? "bg-brand-soft text-brand-strong" : "text-ink hover:bg-bg"
                }`}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className={`block text-xs ${active ? "text-brand-strong/80" : "text-muted"}`}>{hint}</span>
                </span>
                {href === "/conversas" && <CountBadge n={naoLidas} />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl bg-bg p-3 text-xs text-muted">
          Em breve: o agente de IA que responde os clientes sozinho e só te chama na hora de fechar.
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center border-b border-line bg-surface/90 px-4 py-3 backdrop-blur md:hidden">
        <Logo />
      </header>

      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 md:pb-10">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map(({ href, short, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-xs font-semibold ${active ? "text-brand" : "text-muted"}`}
            >
              <Icon className="h-5 w-5" />
              {href === "/conversas" && naoLidas > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2 h-2.5 w-2.5 rounded-full bg-danger" />
              )}
              {short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
