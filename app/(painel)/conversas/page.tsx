"use client";

import { Fragment, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Repeat,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  FlaskConical,
  Image as ImageIcon,
  Info,
  KanbanSquare,
  Loader2,
  LogOut,
  MessageCircle,
  MessagesSquare,
  MoreVertical,
  Paperclip,
  Search,
  SendHorizontal,
  SlidersHorizontal,
  Smile,
  Tag,
  UserRound,
  X,
} from "lucide-react";
import { ChatSkeleton, ConversasSkeleton } from "@/components/Skeleton";
import { Button, Notice } from "@/components/ui";
import { preencher } from "@/lib/config";
import { useConfig } from "@/lib/useConfig";
import { STATUS_INFO, type Lead, type Message } from "@/lib/types";

interface Conversa {
  lead: Lead;
  ultima: Message | null;
  janelaAberta: boolean;
}

const SIMULAR = [
  { texto: "Oi! Quanto custa?", icon: Tag },
  { texto: "Tenho interesse, me explica melhor", icon: Info },
  { texto: "Pode mandar os trabalhos", icon: ImageIcon },
  { texto: "SAIR", icon: LogOut },
];

const EMOJIS = ["😀", "😊", "😉", "👍", "🙏", "👏", "🔥", "🚀", "✅", "💰", "📱", "💻", "🍕", "🍔", "✂️", "📍"];

// Cores no estilo do chat do WhatsApp (tema claro).
const WA = {
  painel: "#f7f8fa",
  fundo: "#f4f1ec",
  minha: "#d9fdd3",
  verde: "#00a884",
  verdeEscuro: "#008069",
  badge: "#1fa855",
  lido: "#53bdeb",
  texto: "#111b21",
  sub: "#667781",
  icone: "#54656f",
  linha: "#e9edef",
};

// Padrão de fundo próprio com desenhos de comida e loja, bem discretos.
const PADRAO = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'><g fill='none' stroke='#e2ddd3' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>` +
    // hambúrguer
    `<path d='M14 30a12 9 0 0 1 24 0z'/><path d='M13 34h26'/><path d='M14 38h24a2 2 0 0 1-2 4H16a2 2 0 0 1-2-4z'/>` +
    // copo com canudo
    `<path d='M68 18h14l-2 24h-10z'/><path d='M76 18l4-8h4'/><path d='M69 26h12'/>` +
    // garfo e faca
    `<path d='M118 14v28M114 14v8a4 4 0 0 0 8 0v-8'/><path d='M132 14c-4 4-4 12 0 14v14'/>` +
    // fatia de pizza
    `<path d='M20 74l22 6-16 22z'/><circle cx='28' cy='82' r='1.6'/><circle cx='31' cy='90' r='1.6'/>` +
    // lojinha
    `<path d='M66 80h24l3 7H63z'/><path d='M65 87v15h26V87'/><path d='M74 102v-8h8v8'/>` +
    // tesoura (barbearia)
    `<circle cx='114' cy='96' r='4'/><circle cx='128' cy='96' r='4'/><path d='M117 93l13-16M125 93l-13-16'/>` +
    // xícara
    `<path d='M16 128h18v8a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8z'/><path d='M34 130h3a3 3 0 0 1 0 6h-3'/>` +
    // sacola
    `<path d='M66 130h22l-2 18H68z'/><path d='M71 130v-3a6 6 0 0 1 12 0v3'/>` +
    // estrela
    `<path d='M121 124l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'/>` +
    `</g></svg>`,
)}")`;

export default function ConversasPage() {
  return (
    <Suspense fallback={null}>
      <Conversas />
    </Suspense>
  );
}

function Conversas() {
  const router = useRouter();
  const params = useSearchParams();
  const selecionado = params.get("lead");

  const [lista, setLista] = useState<Conversa[] | null>(null);
  const [modo, setModo] = useState<"meta" | "simulador">("simulador");
  const [error, setError] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "naoLidas">("todas");

  const loadLista = useCallback(() => {
    fetch("/api/conversas")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setLista(d.conversas);
        setModo(d.modo);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    loadLista();
    const t = setInterval(loadLista, 8000);
    return () => clearInterval(t);
  }, [loadLista]);

  const abrir = (id: string | null) => router.replace(id ? `/conversas?lead=${id}` : "/conversas", { scroll: false });

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (lista ?? []).filter(
      (c) => (filtro === "todas" || c.lead.unread > 0) && (!q || c.lead.name.toLowerCase().includes(q)),
    );
  }, [lista, busca, filtro]);

  // Ocupa toda a área ao lado do menu, como o WhatsApp Web.
  return (
    <div className="flex h-[calc(100dvh-8rem)] flex-col md:h-[calc(100dvh-4rem)]" style={{ color: WA.texto }}>
      {error && (
        <div className="p-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}

      {lista === null && !error && <ConversasSkeleton />}

      {lista?.length === 0 && (
        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-muted" />
          <p className="mt-3 text-lg font-semibold">Nenhuma conversa ainda</p>
          <p className="mt-1 text-muted">
            Vá no quadro e clique em <strong>Abordar pelo WhatsApp</strong>. As conversas aparecem aqui.
          </p>
          <Link href="/quadro">
            <Button size="lg" className="mt-6">
              Ir para o quadro
            </Button>
          </Link>
        </div>
      )}

      {!!lista?.length && (
        <div className="flex min-h-0 flex-1 overflow-hidden bg-white">
          {/* Lista de conversas */}
          <aside
            className={`w-full shrink-0 flex-col md:flex md:w-[340px] md:border-r lg:w-[380px] ${
              selecionado ? "hidden" : "flex"
            }`}
            style={{ borderColor: WA.linha }}
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-3">
              <h1 className="text-[22px] font-bold">Conversas</h1>
              {modo === "simulador" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1cc] px-2.5 py-1 text-xs font-medium text-[#8a6100]">
                  <FlaskConical className="h-3.5 w-3.5" /> Modo simulador
                </span>
              )}
            </div>
            <div className="space-y-3 px-3 pb-3">
              <label className="flex h-10 items-center gap-3 rounded-xl border px-3" style={{ borderColor: WA.linha }}>
                <Search className="h-4 w-4" style={{ color: WA.sub }} />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pesquisar conversa..."
                  aria-label="Pesquisar conversa"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#667781]"
                />
                <button
                  type="button"
                  onClick={() => setFiltro((f) => (f === "todas" ? "naoLidas" : "todas"))}
                  title="Mostrar só não lidas"
                  aria-label="Mostrar só não lidas"
                  aria-pressed={filtro === "naoLidas"}
                  className="rounded-md p-1 hover:bg-black/5"
                >
                  <SlidersHorizontal className="h-4 w-4" style={{ color: filtro === "naoLidas" ? WA.verde : WA.icone }} />
                </button>
              </label>
              <div className="flex gap-2">
                {(["todas", "naoLidas"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFiltro(f)}
                    className="rounded-full px-3.5 py-1.5 text-sm transition-colors"
                    style={
                      filtro === f
                        ? { background: "#e7f6ee", color: WA.verdeEscuro, fontWeight: 600 }
                        : { background: "#f0f2f5", color: WA.sub }
                    }
                  >
                    {f === "todas" ? "Todas" : "Não lidas"}
                  </button>
                ))}
              </div>
            </div>
            <ul className="flex-1 overflow-y-auto border-t" style={{ borderColor: WA.linha }}>
              {visiveis.map((c) => {
                const ativo = selecionado === c.lead.id;
                return (
                  <li key={c.lead.id}>
                    <button
                      onClick={() => abrir(c.lead.id)}
                      className={`flex w-full items-center gap-3 border-l-[3px] px-3 text-left transition-colors ${
                        ativo ? "border-[#00a884] bg-[#e7f6ee]" : "border-transparent hover:bg-[#f7f8fa]"
                      }`}
                    >
                      <Avatar nome={c.lead.name} />
                      <span className="min-w-0 flex-1 border-b py-3 pr-1" style={{ borderColor: WA.linha }}>
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[15px] font-semibold">{c.lead.name}</span>
                          {c.ultima && (
                            <span
                              className="shrink-0 text-xs"
                              style={{ color: c.lead.unread ? WA.badge : WA.sub, fontWeight: c.lead.unread ? 600 : 400 }}
                            >
                              {quando(c.ultima.created_at)}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[13px]" style={{ color: WA.sub }}>
                          {c.ultima?.direction === "out" && <Tique status={c.ultima.status} />}
                          <span className="truncate">{c.ultima?.body.split("\n")[0]}</span>
                          {c.lead.unread > 0 && (
                            <span
                              className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white"
                              style={{ background: WA.badge }}
                            >
                              {c.lead.unread}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {visiveis.length === 0 && (
                <li className="p-6 text-center text-sm" style={{ color: WA.sub }}>
                  Nenhuma conversa encontrada.
                </li>
              )}
            </ul>
          </aside>

          {/* No celular a conversa abre em tela cheia, como no app do WhatsApp */}
          <section
            className={`min-w-0 flex-1 flex-col bg-white ${
              selecionado ? "fixed inset-0 z-50 flex md:static md:z-auto" : "hidden md:flex"
            }`}
          >
            {selecionado ? (
              <Chat key={selecionado} leadId={selecionado} modo={modo} onVoltar={() => abrir(null)} onChange={loadLista} />
            ) : (
              <div
                className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center"
                style={{ backgroundColor: WA.fundo, backgroundImage: PADRAO, color: WA.sub }}
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-sm">
                  <MessagesSquare className="h-9 w-9" style={{ color: WA.verde }} />
                </span>
                <p className="text-xl font-semibold" style={{ color: WA.texto }}>
                  Radar Leads
                </p>
                <p className="max-w-sm text-sm">
                  Escolha uma conversa para ver as mensagens. Quando um cliente responder, ela sobe para o topo com um
                  aviso verde.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Chat({
  leadId,
  modo,
  onVoltar,
  onChange,
}: {
  leadId: string;
  modo: "meta" | "simulador";
  onVoltar: () => void;
  onChange: () => void;
}) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [janela, setJanela] = useState(false);
  const [texto, setTexto] = useState("");
  // No celular o simulador começa fechado para sobrar espaço para as mensagens.
  const [simAberto, setSimAberto] = useState(
    () => modo === "simulador" && typeof window !== "undefined" && window.innerWidth >= 768,
  );
  const [avisoSim, setAvisoSim] = useState(true);
  const [menu, setMenu] = useState<null | "rapidas" | "emoji" | "opcoes">(null);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const qtd = useRef(0);

  const load = useCallback(async () => {
    const r = await fetch(`/api/leads/${leadId}/mensagens`);
    const d = await r.json();
    if (!r.ok) {
      setErro(d.error);
      return;
    }
    setLead(d.lead);
    setMsgs(d.mensagens);
    setJanela(d.janelaAberta);
  }, [leadId]);

  useEffect(() => {
    load().then(onChange);
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load, onChange]);

  useEffect(() => {
    if (msgs.length !== qtd.current) {
      qtd.current = msgs.length;
      fim.current?.scrollIntoView({ block: "end" });
    }
  }, [msgs]);

  const simulador = modo === "simulador" && !!lead && !lead.opted_out;
  // Com o simulador aberto, a barra de baixo escreve como o cliente.
  const alvo: "cliente" | "voce" = simulador && simAberto ? "cliente" : "voce";
  const config = useConfig();
  // Respostas prontas vêm da tela Configurações, já com portfólio, preços e nome do negócio.
  const respostasRapidas = config.respostas_rapidas.map((r) => ({ label: r.label, texto: preencher(r.texto, config, lead ?? undefined) }));
  const podeEscrever = !!lead && !lead.opted_out && janela;
  // Agente de IA: ligado nas Configurações e não pausado nesta conversa.
  const iaDisponivel = config.agente_ativo && !!lead && !lead.opted_out && lead.status !== "fechado" && lead.status !== "descartado";
  const iaLigada = iaDisponivel && !lead?.agente_pausado;
  const ultimaMsg = msgs.at(-1);
  const iaDigitando =
    iaLigada && ultimaMsg?.direction === "in" && Date.now() - new Date(ultimaMsg.created_at).getTime() < 45000;

  async function alternarIa(ligar: boolean) {
    await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agente_pausado: !ligar }),
    });
    await load();
  }
  const mostrarCampo = alvo === "cliente" || podeEscrever;

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? msgs.filter((m) => m.body.toLowerCase().includes(q)) : msgs;
  }, [msgs, busca]);

  async function enviarTexto(body: string, como: "cliente" | "voce") {
    if (!body.trim()) return;
    setEnviando(true);
    setErro("");
    const r =
      como === "cliente"
        ? await fetch("/api/simulador", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ leadId, body }),
          })
        : await fetch(`/api/leads/${leadId}/mensagens`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body }),
          });
    const d = await r.json();
    setEnviando(false);
    if (!r.ok) setErro(d.error);
    else setTexto("");
    await load();
    onChange();
  }

  function inserir(t: string) {
    setTexto((v) => v + t);
    setMenu(null);
    campo.current?.focus();
  }

  if (!lead) {
    return (
      erro ? (
        <div className="m-auto" style={{ color: WA.sub }}>
          {erro}
        </div>
      ) : (
        <ChatSkeleton />
      )
    );
  }

  const waLink = lead.whatsapp ? `https://wa.me/${lead.whatsapp}` : null;

  return (
    <>
      {/* Cabeçalho */}
      <header className="relative flex h-[68px] shrink-0 items-center gap-3 border-b bg-white px-3 md:px-5" style={{ borderColor: WA.linha }}>
        <button onClick={onVoltar} className="-ml-1 rounded-full p-1.5 hover:bg-black/5 md:hidden" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" style={{ color: WA.icone }} />
        </button>
        <Avatar nome={lead.name} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[17px] font-bold">{lead.name}</p>
          <p className="mt-0.5 truncate text-[13px]" style={{ color: WA.sub }}>
            {STATUS_INFO[lead.status].label} • {lead.phone ?? "sem telefone"}
          </p>
        </div>
        {simulador && (
          <button
            onClick={() => setSimAberto((v) => !v)}
            aria-pressed={simAberto}
            className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors"
            style={
              simAberto
                ? { borderColor: WA.verde, background: "#e7f6ee", color: WA.verdeEscuro }
                : { borderColor: "#cfd8d4", color: WA.verdeEscuro }
            }
          >
            <UserRound className="h-4 w-4" />
            <span className="hidden sm:inline">Simular cliente</span>
          </button>
        )}
        {iaDisponivel && (
          <button
            onClick={() => alternarIa(!iaLigada)}
            aria-pressed={iaLigada}
            title={iaLigada ? "A IA está respondendo este cliente. Clique para pausar." : "A IA está pausada. Clique para ela voltar a responder."}
            className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors"
            style={
              iaLigada
                ? { borderColor: WA.verde, background: WA.verde, color: "#fff" }
                : { borderColor: "#cfd8d4", color: WA.sub }
            }
          >
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">{iaLigada ? "IA respondendo" : "IA pausada"}</span>
          </button>
        )}
        <span className="mx-1 hidden h-6 w-px bg-[#e9edef] sm:block" aria-hidden />
        <button
          onClick={() => {
            setBuscaAberta((v) => !v);
            setBusca("");
          }}
          className="rounded-full p-2 hover:bg-black/5"
          aria-label="Pesquisar na conversa"
          aria-pressed={buscaAberta}
        >
          <Search className="h-5 w-5" style={{ color: buscaAberta ? WA.verde : WA.icone }} />
        </button>
        <div className="relative">
          <button
            onClick={() => setMenu((m) => (m === "opcoes" ? null : "opcoes"))}
            className="rounded-full p-2 hover:bg-black/5"
            aria-label="Mais opções"
            aria-expanded={menu === "opcoes"}
          >
            <MoreVertical className="h-5 w-5" style={{ color: WA.icone }} />
          </button>
          {menu === "opcoes" && (
            <div className="absolute top-11 right-0 z-20 w-56 overflow-hidden rounded-xl border bg-white py-1 text-sm shadow-lg" style={{ borderColor: WA.linha }}>
              <Link href="/quadro" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#f7f8fa]">
                <KanbanSquare className="h-4 w-4" style={{ color: WA.icone }} /> Ver no quadro
              </Link>
              {waLink && (
                <a href={waLink} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#f7f8fa]">
                  <ExternalLink className="h-4 w-4" style={{ color: WA.icone }} /> Abrir no meu WhatsApp
                </a>
              )}
              <button onClick={onVoltar} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[#f7f8fa]">
                <X className="h-4 w-4" style={{ color: WA.icone }} /> Fechar conversa
              </button>
            </div>
          )}
        </div>
      </header>

      {lead.agente_resumo && (
        <div
          className={`flex items-start gap-3 border-b px-4 py-2.5 text-sm ${lead.agente_pausado ? "bg-[#e7f6ee]" : "bg-[#fff6dc]"}`}
          style={{ borderColor: WA.linha }}
        >
          <Bot className={`mt-0.5 h-5 w-5 shrink-0 ${lead.agente_pausado ? "text-[#157347]" : "text-[#8a6100]"}`} />
          <div className="min-w-0 flex-1">
            <p className={`font-semibold ${lead.agente_pausado ? "text-[#0f5c38]" : "text-[#8a6100]"}`}>
              {lead.agente_pausado ? "A IA passou este cliente para você" : "Atenção"}
            </p>
            <p className="text-[#3b4a54]">{lead.agente_resumo}</p>
          </div>
          {lead.agente_pausado && iaDisponivel && (
            <button
              onClick={() => alternarIa(true)}
              className="shrink-0 rounded-full border border-[#157347] px-3 py-1 text-xs font-semibold text-[#157347] hover:bg-white"
            >
              Religar IA
            </button>
          )}
        </div>
      )}

      {buscaAberta && (
        <div className="flex items-center gap-2 border-b bg-white px-4 py-2" style={{ borderColor: WA.linha }}>
          <Search className="h-4 w-4" style={{ color: WA.sub }} />
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Pesquisar mensagens..."
            aria-label="Pesquisar mensagens"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
          {busca && (
            <span className="text-xs" style={{ color: WA.sub }}>
              {filtradas.length} {filtradas.length === 1 ? "mensagem" : "mensagens"}
            </span>
          )}
        </div>
      )}

      {/* Mensagens */}
      <div
        className="flex-1 overflow-y-auto px-3 py-3 sm:px-[5%]"
        style={{ backgroundColor: WA.fundo, backgroundImage: PADRAO }}
        onClick={() => setMenu(null)}
      >
        {modo === "simulador" && avisoSim && (
          <div className="sticky top-0 z-10 mx-auto mb-3 flex max-w-3xl items-center gap-3 rounded-xl border border-[#f3dc9a] bg-[#fff6dc] px-4 py-2.5 text-sm shadow-sm">
            <FlaskConical className="h-5 w-5 shrink-0 text-[#8a6100]" />
            <span className="font-semibold whitespace-nowrap text-[#8a6100]">Modo simulador ativo</span>
            <span className="hidden h-8 w-px bg-[#f3dc9a] sm:block" aria-hidden />
            <span className="hidden flex-1 text-[#6b5a2e] sm:block">
              Estas mensagens não saem de verdade. Use “Simular cliente” para responder como ele.
            </span>
            <button onClick={() => setAvisoSim(false)} aria-label="Fechar aviso" className="ml-auto text-[#8a6100]">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {filtradas.map((m, i) => {
          const anterior = filtradas[i - 1];
          const novoDia = !anterior || diaDe(anterior.created_at) !== diaDe(m.created_at);
          const mesmoLado = !!anterior && !novoDia && anterior.direction === m.direction;
          return (
            <Fragment key={m.id}>
              {novoDia && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-lg bg-white px-3 py-1 text-xs shadow-sm" style={{ color: WA.sub }}>
                    {rotuloDia(m.created_at)}
                  </span>
                </div>
              )}
              <Bolha m={m} cauda={!mesmoLado} destaque={busca.trim()} />
            </Fragment>
          );
        })}
        {iaDigitando && !busca && (
          <div className="mt-2 flex justify-end">
            <div className="flex items-center gap-2 rounded-xl rounded-tr-none px-3 py-2 text-[13px] shadow-[0_1px_0.5px_rgba(11,20,26,.13)]" style={{ background: WA.minha, color: WA.sub }}>
              <Bot className="h-4 w-4" style={{ color: WA.verde }} />
              IA digitando
              <span className="flex gap-0.5" aria-hidden>
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" />
              </span>
            </div>
          </div>
        )}
        {busca && filtradas.length === 0 && (
          <p className="mt-6 text-center text-sm" style={{ color: WA.sub }}>
            Nenhuma mensagem com “{busca}”.
          </p>
        )}
        {lead.opted_out && (
          <div className="my-3 flex justify-center">
            <span className="rounded-lg bg-white px-3 py-1 text-xs text-[#b42318] shadow-sm">
              Este contato pediu para não receber mensagens
            </span>
          </div>
        )}
        <div ref={fim} />
      </div>

      {/* Rodapé: simulador + barra de digitação */}
      <footer
        className="shrink-0 space-y-2 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5"
        style={{ background: WA.painel }}
      >
        {simulador && simAberto && (
          <div className="rounded-2xl border bg-white p-3 shadow-sm" style={{ borderColor: WA.linha }}>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fff1cc]">
                <UserRound className="h-5 w-5 text-[#8a6100]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Responder como o cliente</p>
                <p className="text-xs" style={{ color: WA.sub }}>
                  Use uma das sugestões abaixo ou escreva sua própria mensagem.
                </p>
              </div>
              <button onClick={() => setSimAberto(false)} aria-label="Fechar simulador" className="p-1" style={{ color: WA.icone }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5">
              {SIMULAR.map(({ texto: t, icon: Icon }) => (
                <button
                  key={t}
                  onClick={() => enviarTexto(t, "cliente")}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm hover:bg-[#f7f8fa]"
                  style={{ borderColor: "#d5ddd9" }}
                >
                  <Icon className="h-4 w-4" style={{ color: WA.verdeEscuro }} />
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        {erro && <p className="px-1 text-sm text-[#b42318]">{erro}</p>}

        {mostrarCampo && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviarTexto(texto, alvo);
            }}
            className="relative flex items-end gap-1 rounded-2xl border bg-white p-1.5 shadow-sm"
            style={{ borderColor: WA.linha }}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "rapidas" ? null : "rapidas"))}
                className="rounded-full p-2 hover:bg-black/5"
                title={alvo === "cliente" ? "Sugestões do cliente" : "Respostas prontas"}
                aria-label={alvo === "cliente" ? "Sugestões do cliente" : "Respostas prontas"}
                aria-expanded={menu === "rapidas"}
              >
                <Paperclip className="h-5 w-5" style={{ color: menu === "rapidas" ? WA.verde : WA.icone }} />
              </button>
              {menu === "rapidas" && (
                <div className="absolute bottom-12 left-0 z-20 w-64 overflow-hidden rounded-xl border bg-white py-1 text-sm shadow-lg" style={{ borderColor: WA.linha }}>
                  <p className="px-4 pt-2 pb-1 text-xs font-semibold" style={{ color: WA.sub }}>
                    {alvo === "cliente" ? "O cliente diz..." : "Respostas prontas"}
                  </p>
                  {(alvo === "cliente" ? SIMULAR.map((s) => ({ label: s.texto, texto: s.texto })) : respostasRapidas).map(
                    (r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => {
                          setTexto(r.texto);
                          setMenu(null);
                          campo.current?.focus();
                        }}
                        className="block w-full px-4 py-2 text-left hover:bg-[#f7f8fa]"
                      >
                        {r.label}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviarTexto(texto, alvo);
                }
              }}
              rows={Math.min(5, Math.max(1, texto.split("\n").length))}
              placeholder={alvo === "cliente" ? "Mensagem do cliente..." : "Digite uma mensagem"}
              aria-label={alvo === "cliente" ? "Mensagem do cliente (simulador)" : "Sua resposta"}
              className="min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-[#667781]"
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "emoji" ? null : "emoji"))}
                className="rounded-full p-2 hover:bg-black/5"
                aria-label="Emojis"
                aria-expanded={menu === "emoji"}
              >
                <Smile className="h-5 w-5" style={{ color: menu === "emoji" ? WA.verde : WA.icone }} />
              </button>
              {menu === "emoji" && (
                <div className="absolute right-0 bottom-12 z-20 grid w-56 grid-cols-8 gap-1 rounded-xl border bg-white p-2 shadow-lg" style={{ borderColor: WA.linha }}>
                  {EMOJIS.map((e) => (
                    <button key={e} type="button" onClick={() => inserir(e)} className="rounded-md p-1 text-lg hover:bg-[#f0f2f5]">
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={enviando || !texto.trim()}
              aria-label={alvo === "cliente" ? "Cliente envia" : "Enviar"}
              className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
              style={{ background: alvo === "cliente" ? WA.verdeEscuro : WA.verde }}
            >
              {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
            </button>
          </form>
        )}

        {!podeEscrever && (
          <p className="flex items-start gap-2 rounded-xl bg-[#f0f2f5] px-3 py-2 text-[13px]" style={{ color: WA.sub }}>
            {lead.opted_out ? (
              <>
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> Este contato pediu para não receber mensagens.
              </>
            ) : (
              <>
                {lead.last_inbound_at ? <Clock className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
                {lead.last_inbound_at
                  ? "Passaram mais de 24h desde a última mensagem do cliente. Pelas regras do WhatsApp, você só pode escrever quando ele responder."
                  : "Aguardando o cliente responder. Pelas regras do WhatsApp, você só pode escrever depois da resposta dele."}
                {simulador && !simAberto && " Use “Simular cliente” para responder como ele."}
              </>
            )}
          </p>
        )}
      </footer>
    </>
  );
}

function Bolha({ m, cauda, destaque }: { m: Message; cauda: boolean; destaque: string }) {
  const minha = m.direction === "out";
  const cor = minha ? WA.minha : "#ffffff";
  return (
    <div className={`flex ${minha ? "justify-end" : "justify-start"} ${cauda ? "mt-2" : "mt-0.5"}`}>
      <div
        className={`relative max-w-[85%] rounded-xl px-3 pt-2 pb-1.5 text-[14.5px] leading-[20px] shadow-[0_1px_0.5px_rgba(11,20,26,.13)] sm:max-w-[65%] ${
          cauda ? (minha ? "rounded-tr-none" : "rounded-tl-none") : ""
        }`}
        style={{ background: cor }}
      >
        {cauda && (
          <svg
            viewBox="0 0 8 13"
            width="8"
            height="13"
            className={`absolute top-0 ${minha ? "-right-2" : "-left-2 -scale-x-100"}`}
            aria-hidden
          >
            <path d="M0 0h8L1.5 9.5A2 2 0 0 1 0 8.2z" fill={cor} />
          </svg>
        )}
        {m.followup ? (
          <p className="mb-1 flex items-center gap-1 text-[12px] font-semibold" style={{ color: WA.verdeEscuro }}>
            <Repeat className="h-3.5 w-3.5" /> Follow-up automático
          </p>
        ) : (
          m.kind === "template" && (
            <p className="mb-1 text-[12px] font-semibold" style={{ color: WA.verdeEscuro }}>
              Primeira mensagem (modelo aprovado)
            </p>
          )
        )}
        {m.ia && cauda && (
          <p className="mb-0.5 flex items-center gap-1 text-[12px] font-semibold" style={{ color: WA.verdeEscuro }}>
            <Bot className="h-3.5 w-3.5" /> Respondido pela IA
          </p>
        )}
        <span className="break-words whitespace-pre-wrap">{formatar(m.body, destaque)}</span>
        {/* Espaço reservado para a hora não ficar por cima do texto */}
        <span className="inline-block w-[72px]" aria-hidden />
        <span className="absolute right-3 bottom-1.5 flex items-center gap-1 text-[11px]" style={{ color: WA.sub }}>
          {hora(m.created_at)}
          {minha && <Tique status={m.status} />}
        </span>
        {m.status === "failed" && (
          <p className="mt-1 text-xs text-[#b42318]">Não entregue{m.error ? `: ${m.error}` : ""}</p>
        )}
      </div>
    </div>
  );
}

function Tique({ status }: { status: Message["status"] }) {
  if (status === "failed") return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#b42318]" aria-label="Falhou" />;
  if (status === "read") return <CheckCheck className="h-4 w-4 shrink-0" style={{ color: WA.lido }} aria-label="Lida" />;
  if (status === "delivered") return <CheckCheck className="h-4 w-4 shrink-0" aria-label="Entregue" />;
  return <Check className="h-4 w-4 shrink-0" aria-label="Enviada" />;
}

const AVATAR_CORES = ["#00a884", "#2bb3e0", "#ff8a65", "#9575cd", "#f4a62a", "#26a69a", "#ec407a", "#7cb342"];

function Avatar({ nome }: { nome: string }) {
  const palavras = nome.split(/\s+/).filter((p) => p.length > 2);
  const iniciais = (palavras.length ? palavras : [nome])
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const cor = AVATAR_CORES[[...nome].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_CORES.length];
  return (
    <span
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-white"
      style={{ background: cor }}
    >
      {iniciais || "?"}
    </span>
  );
}

/** Links clicáveis e, se houver busca, o termo destacado. */
function formatar(texto: string, destaque: string) {
  return texto.split(/(https?:\/\/\S+)/g).map((parte, i) => {
    if (/^https?:\/\//.test(parte)) {
      return (
        <a key={i} href={parte} target="_blank" rel="noreferrer" className="text-[#027eb5] hover:underline">
          {parte}
        </a>
      );
    }
    if (!destaque) return <Fragment key={i}>{parte}</Fragment>;
    const re = new RegExp(`(${destaque.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    return (
      <Fragment key={i}>
        {parte.split(re).map((p, j) =>
          j % 2 === 1 ? (
            <mark key={j} className="rounded bg-[#ffe58f] px-0.5">
              {p}
            </mark>
          ) : (
            p
          ),
        )}
      </Fragment>
    );
  });
}

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function diaDe(iso: string) {
  return new Date(iso).toDateString();
}

function rotuloDia(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return "Hoje";
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function quando(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return hora(iso);
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
