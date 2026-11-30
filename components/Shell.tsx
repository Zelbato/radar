"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AvisoToast } from "./AvisoToast";
import { Bell, FlaskConical, KanbanSquare, LayoutDashboard, Menu, Settings, MessageCircle, Search, Wifi, X } from "lucide-react";

const NAV = [
  { secao: "Visão geral", href: "/inicio", label: "Início", short: "Início", hint: "Resumo das suas vendas", icon: LayoutDashboard },
  { secao: "Prospecção", href: "/buscar", label: "Buscar clientes", short: "Buscar", hint: "Ache negócios sem site", icon: Search },
  { secao: "Comercial", href: "/quadro", label: "Quadro", short: "Quadro", hint: "Acompanhe cada contato", icon: KanbanSquare },
  { secao: "Comercial", href: "/conversas", label: "Conversas", short: "Conversas", hint: "Mensagens do WhatsApp", icon: MessageCircle },
  { secao: "Gerenciamento", href: "/configuracoes", label: "Configurações", short: "Ajustes", hint: "Mensagens, preços e limites", icon: Settings },
];

/** A barra de baixo do celular tem espaço para 4. Configurações fica no menu (botão de 3 linhas). */
const NAV_CELULAR = NAV.filter((n) => n.href !== "/configuracoes");

const CHAVE_MENU = "radar:menu-recolhido";

/** Quantas conversas têm mensagem nova e se o WhatsApp está no simulador. Atualiza a cada 15s. */
function useStatus(path: string) {
  const [naoLidas, setNaoLidas] = useState(0);
  const [modo, setModo] = useState<"meta" | "simulador" | null>(null);
  useEffect(() => {
    let vivo = true;
    const load = () =>
      fetch("/api/conversas")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!vivo || !d) return;
          setNaoLidas(d.naoLidas);
          setModo(d.modo);
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [path]);

  // Abordagens automáticas: enquanto o painel estiver aberto, avisa o servidor a cada minuto.
  // Ele só manda uma mensagem se estiver ligado, no horário e já tiver passado o intervalo.
  useEffect(() => {
    const tique = () => fetch("/api/agenda", { method: "POST" }).catch(() => {});
    const primeiro = setTimeout(tique, 5000);
    const t = setInterval(tique, 60000);
    return () => {
      clearTimeout(primeiro);
      clearInterval(t);
    };
  }, []);
  return { naoLidas, modo };
}

function CountBadge({ n, claro }: { n: number; claro?: boolean }) {
  if (!n) return null;
  return (
    <span
      className={`ml-auto min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-bold ${
        claro ? "bg-white text-brand-strong" : "bg-danger text-white"
      }`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Logo do radar. `claro` = versão para fundo verde (header). */
export function Logo({ soIcone, claro }: { soIcone?: boolean; claro?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        viewBox="0 0 32 32"
        className={`h-8 w-8 shrink-0 ${claro ? "rounded-lg ring-2 ring-white/30" : ""}`}
        aria-hidden
      >
        {/* Radar: varredura procurando, ponto amarelo = lead encontrado */}
        <rect width="32" height="32" rx="8" fill={claro ? "var(--color-brand-strong)" : "var(--color-brand)"} />
        <circle cx="16" cy="16" r="10.5" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
        <circle cx="16" cy="16" r="5.75" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
        <path d="M16 16 L16 5.5 A10.5 10.5 0 0 1 25.09 10.75 Z" fill="#fff" fillOpacity=".22" />
        <path d="M16 16 L25.09 10.75" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="16" r="1.9" fill="#fff" />
        <circle cx="21.2" cy="22" r="4" fill="#FFD43B" fillOpacity=".3" />
        <circle cx="21.2" cy="22" r="2.3" fill="#FFD43B" />
      </svg>
      {!soIcone && (
        <span className={`text-lg font-bold tracking-tight ${claro ? "text-white" : ""}`}>
          Radar <span className={claro ? "text-[#b9f0cf]" : "text-brand"}>Leads</span>
        </span>
      )}
    </div>
  );
}

function NavLinks({
  path,
  naoLidas,
  recolhido,
  onNavigate,
}: {
  path: string;
  naoLidas: number;
  recolhido: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className={`flex flex-col gap-1 ${recolhido ? "items-center" : ""}`}>
      {NAV.map(({ secao, href, label, hint, icon: Icon }, i) => {
        const active = path.startsWith(href);
        // Título da seção (Visão geral, Prospecção...) quando muda de grupo. Recolhido: só um tracinho.
        const novaSecao = i === 0 || NAV[i - 1].secao !== secao;
        const titulo = novaSecao ? (
          recolhido ? (
            i > 0 && <span key={`s-${secao}`} className="my-1.5 h-px w-8 bg-line" aria-hidden />
          ) : (
            <span key={`s-${secao}`} className={`px-3 pb-1 text-[11px] font-bold tracking-wider text-muted uppercase ${i ? "pt-4" : ""}`}>
              {secao}
            </span>
          )
        ) : null;
        if (recolhido) {
          return [
            titulo,
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              onClick={onNavigate}
              className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                active ? "bg-brand text-white shadow-sm" : "text-brand-strong hover:bg-brand-soft"
              }`}
            >
              <Icon className="h-5 w-5" />
              {href === "/conversas" && naoLidas > 0 && !active && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-white" />
              )}
            </Link>,
          ];
        }
        return [
          titulo,
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors ${
              active ? "bg-brand text-white shadow-sm" : "text-ink hover:bg-brand-soft"
            }`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${active ? "" : "text-brand"}`} />
            <span className="min-w-0">
              <span className="block font-semibold">{label}</span>
              <span className={`block text-xs ${active ? "text-white/80" : "text-muted"}`}>{hint}</span>
            </span>
            {href === "/conversas" && <CountBadge n={naoLidas} claro={active} />}
          </Link>,
        ];
      })}
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { naoLidas, modo } = useStatus(path);
  const telaCheia = path.startsWith("/conversas");

  // null = você ainda não mexeu: Conversas começa recolhido (estilo WhatsApp Web), o resto aberto.
  const [preferencia, setPreferencia] = useState<boolean | null>(null);
  const [gaveta, setGaveta] = useState(false);
  useEffect(() => {
    try {
      const v = localStorage.getItem(CHAVE_MENU);
      if (v !== null) setPreferencia(v === "1");
    } catch {
      // sem localStorage: usa o padrão
    }
  }, []);
  useEffect(() => setGaveta(false), [path]);

  const recolhido = preferencia ?? telaCheia;

  function alternarMenu() {
    // No celular o botão abre a gaveta; no computador recolhe/expande a barra lateral.
    if (window.matchMedia("(max-width: 767px)").matches) {
      setGaveta((v) => !v);
      return;
    }
    const novo = !recolhido;
    setPreferencia(novo);
    try {
      localStorage.setItem(CHAVE_MENU, novo ? "1" : "0");
    } catch {
      // ignora
    }
  }

  const atual = NAV.find((n) => path.startsWith(n.href));

  return (
    <div className="min-h-dvh">
      {/* Header verde */}
      <header className="sticky top-0 z-40 flex h-16 items-center gap-2 bg-brand px-3 text-white shadow-[0_2px_8px_rgba(15,92,56,.25)] sm:px-4">
        <button
          onClick={alternarMenu}
          className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/15"
          aria-label={recolhido ? "Abrir menu" : "Recolher menu"}
          title={recolhido ? "Abrir menu" : "Recolher menu"}
        >
          <Menu className="h-6 w-6" />
        </button>
        <Link href="/inicio" className="mr-2">
          <Logo claro />
        </Link>
        {atual && (
          <>
            <span className="hidden h-6 w-px bg-white/25 lg:block" aria-hidden />
            <span className="hidden text-sm font-medium text-white/85 lg:block">{atual.label}</span>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {modo && (
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex ${
                modo === "simulador" ? "bg-[#fff1cc] text-[#8a6100]" : "bg-white/15 text-white"
              }`}
              title={modo === "simulador" ? "Nenhuma mensagem sai de verdade" : "Conectado à API oficial do WhatsApp"}
            >
              {modo === "simulador" ? <FlaskConical className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
              {modo === "simulador" ? "Modo simulador" : "WhatsApp conectado"}
            </span>
          )}
          <Link
            href="/conversas"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/15"
            aria-label={naoLidas ? `${naoLidas} conversas com mensagem nova` : "Conversas"}
            title={naoLidas ? `${naoLidas} conversas com mensagem nova` : "Conversas"}
          >
            <Bell className="h-5 w-5" />
            {naoLidas > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFD43B] px-1 text-[10px] font-bold text-brand-strong">
                {naoLidas > 9 ? "9+" : naoLidas}
              </span>
            )}
          </Link>
        </div>
      </header>

      <div className="md:flex">
        {/* Menu lateral (computador) */}
        <aside
          className={`sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col border-r border-line bg-white py-5 transition-[width] duration-200 md:flex ${
            recolhido ? "w-[72px] items-center px-2" : "w-64 px-3"
          }`}
        >
          <NavLinks path={path} naoLidas={naoLidas} recolhido={recolhido} />
        </aside>

        <main className={`min-w-0 flex-1 ${telaCheia ? "pb-16 md:pb-0" : "px-4 pt-6 pb-28 sm:px-8 md:pb-10"}`}>
          {children}
        </main>
      </div>

      {/* Gaveta do menu (celular) */}
      {gaveta && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button className="absolute inset-0 bg-black/40" onClick={() => setGaveta(false)} aria-label="Fechar menu" />
          <aside className="relative flex h-full w-72 max-w-[85%] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between bg-brand px-4">
              <Logo claro />
              <button
                onClick={() => setGaveta(false)}
                className="rounded-xl p-2 text-white hover:bg-white/15"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 p-3">
              <NavLinks path={path} naoLidas={naoLidas} recolhido={false} onNavigate={() => setGaveta(false)} />
            </div>
          </aside>
        </div>
      )}

      <AvisoToast />

      {/* Barra de baixo (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV_CELULAR.map(({ href, short, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-1 py-2 text-xs font-semibold ${active ? "text-brand" : "text-muted"}`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-brand-soft" : ""}`}>
                <Icon className="h-5 w-5" />
              </span>
              {href === "/conversas" && naoLidas > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-3 h-2.5 w-2.5 rounded-full bg-danger" />
              )}
              {short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
