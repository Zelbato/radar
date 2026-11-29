"use client";

import { Fragment, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  KanbanSquare,
  Loader2,
  Lock,
  MessageCircle,
  Search,
  SendHorizontal,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { PORTFOLIO_URL } from "@/lib/config";
import { STATUS_INFO, type Lead, type Message } from "@/lib/types";

interface Conversa {
  lead: Lead;
  ultima: Message | null;
  janelaAberta: boolean;
}

const RESPOSTAS_RAPIDAS = [
  {
    label: "Mandar portfólio",
    texto: `Claro! Aqui estão alguns trabalhos que já fiz: ${PORTFOLIO_URL}\n\nQual deles mais combina com o que você imagina?`,
  },
  {
    label: "Passar preços",
    texto:
      "Os valores dependem do que você precisa:\n\n• Landing page (uma página com cardápio, fotos e botão de WhatsApp): a partir de R$ 259\n• Site completo ou sistema de pedidos: de R$ 500 a R$ 900\n\nO que faz mais sentido pro seu negócio?",
  },
  {
    label: "Como funciona",
    texto:
      "Funciona assim: a gente conversa sobre o que você precisa, eu monto uma prévia, você aprova e eu coloco no ar. Normalmente fica pronto em poucos dias.",
  },
];

const SIMULAR = ["Oi! Quanto custa?", "Tenho interesse, me explica melhor", "Pode mandar os trabalhos", "SAIR"];

// Cores no estilo do chat do WhatsApp (tema claro).
const WA = {
  painel: "#f0f2f5",
  fundo: "#efeae2",
  minha: "#d9fdd3",
  verde: "#00a884",
  badge: "#25d366",
  lido: "#53bdeb",
  texto: "#111b21",
  sub: "#667781",
  linha: "#e9edef",
};

// Padrão de fundo próprio (rabiscos discretos), em SVG inline.
const PADRAO = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><g fill='none' stroke='#d9d2c5' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round' opacity='.55'><circle cx='18' cy='20' r='7'/><path d='M50 14l6 10h-12z'/><path d='M88 16c4-6 12-6 14 0s-8 10-14 14c-6-4-16-8-14-14s10-6 14 0z'/><rect x='12' y='60' width='14' height='10' rx='2'/><path d='M14 60v-3a5 5 0 0 1 10 0v3'/><path d='M50 62h16M58 54v16'/><circle cx='94' cy='64' r='3'/><circle cx='104' cy='58' r='2'/><path d='M20 100c6-6 12 6 18 0'/><path d='M60 96l4 8 8 1-6 6 2 8-8-4-8 4 2-8-6-6 8-1z'/><path d='M92 98h16v12h-16zM92 98l8 6 8-6'/></g></svg>`,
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

  return (
    <div className="-mx-4 -mt-6 flex h-[calc(100dvh-8.6rem)] flex-col sm:-mx-8 md:mx-0 md:mt-0 md:h-[calc(100dvh-4rem)]">
      {error && (
        <div className="mb-4 px-4 md:px-0">
          <Notice tone="red">{error}</Notice>
        </div>
      )}

      {lista === null && !error && (
        <div className="flex items-center gap-2 p-4 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" /> Carregando...
        </div>
      )}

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
        <div
          className="flex min-h-0 flex-1 overflow-hidden bg-white md:rounded-xl md:border md:shadow-sm"
          style={{ borderColor: WA.linha, color: WA.texto }}
        >
          {/* Lista de conversas */}
          <aside
            className={`w-full shrink-0 flex-col md:flex md:w-[360px] md:border-r ${selecionado ? "hidden" : "flex"}`}
            style={{ borderColor: WA.linha }}
          >
            <div className="flex h-[60px] shrink-0 items-center justify-between px-4" style={{ background: WA.painel }}>
              <span className="text-lg font-bold">Conversas</span>
              {modo === "simulador" && (
                <span className="rounded-full bg-[#fff3c4] px-2.5 py-1 text-xs font-medium text-[#7a5b00]">
                  Modo simulador
                </span>
              )}
            </div>
            <div className="space-y-2 border-b px-3 py-2" style={{ borderColor: WA.linha }}>
              <label className="flex h-9 items-center gap-3 rounded-lg px-3" style={{ background: WA.painel }}>
                <Search className="h-4 w-4" style={{ color: WA.sub }} />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pesquisar conversa"
                  aria-label="Pesquisar conversa"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#667781]"
                />
              </label>
              <div className="flex gap-2">
                {(["todas", "naoLidas"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFiltro(f)}
                    className="rounded-full px-3 py-1 text-sm transition-colors"
                    style={
                      filtro === f
                        ? { background: "#d9fdd3", color: "#008069", fontWeight: 600 }
                        : { background: WA.painel, color: WA.sub }
                    }
                  >
                    {f === "todas" ? "Todas" : "Não lidas"}
                  </button>
                ))}
              </div>
            </div>
            <ul className="flex-1 overflow-y-auto">
              {visiveis.map((c) => {
                const ativo = selecionado === c.lead.id;
                return (
                  <li key={c.lead.id}>
                    <button
                      onClick={() => abrir(c.lead.id)}
                      className={`flex w-full items-center gap-3 px-3 text-left transition-colors ${
                        ativo ? "bg-[#f0f2f5]" : "hover:bg-[#f5f6f6]"
                      }`}
                    >
                      <Avatar nome={c.lead.name} />
                      <span className="min-w-0 flex-1 border-b py-3 pr-1" style={{ borderColor: WA.linha }}>
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[15px]">{c.lead.name}</span>
                          {c.ultima && (
                            <span
                              className="shrink-0 text-xs"
                              style={{ color: c.lead.unread ? WA.badge : WA.sub, fontWeight: c.lead.unread ? 600 : 400 }}
                            >
                              {quando(c.ultima.created_at)}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-sm" style={{ color: WA.sub }}>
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

          {/* Chat */}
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
                className="flex flex-1 flex-col items-center justify-center gap-3 border-b-[6px] p-8 text-center"
                style={{ background: "#f8f9fa", borderColor: WA.verde, color: WA.sub }}
              >
                <MessageCircle className="h-16 w-16" strokeWidth={1.2} style={{ color: "#c5ccd1" }} />
                <p className="text-2xl font-light" style={{ color: "#41525d" }}>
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
  const [sim, setSim] = useState("");
  // No celular o simulador começa fechado para sobrar espaço para as mensagens.
  const [simAberto, setSimAberto] = useState(
    () => modo === "simulador" && typeof window !== "undefined" && window.innerWidth >= 768,
  );
  const [rapidas, setRapidas] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const fim = useRef<HTMLDivElement>(null);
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

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    setErro("");
    const r = await fetch(`/api/leads/${leadId}/mensagens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: texto }),
    });
    const d = await r.json();
    setEnviando(false);
    if (!r.ok) setErro(d.error);
    else setTexto("");
    await load();
    onChange();
  }

  async function simular(body: string) {
    if (!body.trim()) return;
    setErro("");
    const r = await fetch("/api/simulador", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, body }),
    });
    const d = await r.json();
    if (!r.ok) setErro(d.error);
    else setSim("");
    await load();
    onChange();
  }

  if (!lead) {
    return (
      <div className="m-auto flex items-center gap-2" style={{ color: WA.sub }}>
        {erro || (
          <>
            <Loader2 className="h-5 w-5 animate-spin" /> Carregando...
          </>
        )}
      </div>
    );
  }

  const podeEscrever = !lead.opted_out && janela;

  return (
    <>
      {/* Cabeçalho */}
      <header className="flex h-[60px] shrink-0 items-center gap-3 px-3 md:px-4" style={{ background: WA.painel }}>
        <button onClick={onVoltar} className="-ml-1 rounded-full p-1.5 hover:bg-black/5 md:hidden" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" style={{ color: "#54656f" }} />
        </button>
        <Avatar nome={lead.name} pequeno />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[16px]">{lead.name}</p>
          <p className="truncate text-xs" style={{ color: WA.sub }}>
            {STATUS_INFO[lead.status].label} · {lead.phone ?? "sem telefone"}
          </p>
        </div>
        {modo === "simulador" && (
          <button
            onClick={() => setSimAberto((v) => !v)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
            style={simAberto ? { background: "#fff3c4", color: "#7a5b00" } : { color: "#54656f" }}
            aria-pressed={simAberto}
          >
            <UserRound className="h-4 w-4" />
            <span className="hidden sm:inline">Simular cliente</span>
          </button>
        )}
        <Link
          href="/quadro"
          className="rounded-full p-2 hover:bg-black/5"
          title="Ver no quadro"
          aria-label="Ver no quadro"
        >
          <KanbanSquare className="h-5 w-5" style={{ color: "#54656f" }} />
        </Link>
      </header>

      {/* Mensagens */}
      <div
        className="flex-1 overflow-y-auto px-3 py-3 sm:px-[6%]"
        style={{ backgroundColor: WA.fundo, backgroundImage: PADRAO }}
      >
        <div className="mx-auto mb-3 flex max-w-md items-start justify-center gap-1.5 rounded-lg bg-[#ffeecd] px-3 py-1.5 text-center text-xs text-[#54656f] shadow-sm">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" />
          {modo === "simulador"
            ? "Modo simulador: estas mensagens não saem de verdade. Use \"Simular cliente\" para responder como ele."
            : "Conversa pela API oficial do WhatsApp. O cliente vê as mensagens no WhatsApp dele."}
        </div>

        {msgs.map((m, i) => {
          const anterior = msgs[i - 1];
          const novoDia = !anterior || diaDe(anterior.created_at) !== diaDe(m.created_at);
          const mesmoLado = !!anterior && !novoDia && anterior.direction === m.direction;
          return (
            <Fragment key={m.id}>
              {novoDia && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-lg bg-white px-3 py-1 text-xs uppercase shadow-sm" style={{ color: WA.sub }}>
                    {rotuloDia(m.created_at)}
                  </span>
                </div>
              )}
              <Bolha m={m} cauda={!mesmoLado} />
            </Fragment>
          );
        })}
        {lead.opted_out && (
          <div className="my-3 flex justify-center">
            <span className="rounded-lg bg-white px-3 py-1 text-xs shadow-sm" style={{ color: "#b42318" }}>
              Este contato pediu para não receber mensagens
            </span>
          </div>
        )}
        <div ref={fim} />
      </div>

      {/* Simulador */}
      {modo === "simulador" && simAberto && !lead.opted_out && (
        <div className="shrink-0 border-t border-[#f3d98b] bg-[#fff8e1] px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7a5b00]">Responder como o cliente</span>
            <button onClick={() => setSimAberto(false)} aria-label="Fechar simulador" className="text-[#7a5b00]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {SIMULAR.map((t) => (
              <button
                key={t}
                onClick={() => simular(t)}
                className="shrink-0 rounded-full border border-[#f3d98b] bg-white px-3 py-1 text-xs text-[#7a5b00] hover:bg-[#fffdf5]"
              >
                {t}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              simular(sim);
            }}
            className="flex gap-2"
          >
            <input
              value={sim}
              onChange={(e) => setSim(e.target.value)}
              placeholder="Mensagem do cliente..."
              aria-label="Mensagem do cliente (simulador)"
              className="h-9 min-w-0 flex-1 rounded-lg border border-[#f3d98b] bg-white px-3 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!sim.trim()}
              className="rounded-lg bg-[#7a5b00] px-3 text-sm font-medium text-white disabled:opacity-40"
            >
              Cliente envia
            </button>
          </form>
        </div>
      )}

      {/* Barra de digitação */}
      <footer className="shrink-0 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-4" style={{ background: WA.painel }}>
        {erro && <p className="mb-1.5 px-2 text-sm text-[#b42318]">{erro}</p>}

        {!podeEscrever ? (
          <p className="flex items-start gap-2 px-2 py-2 text-sm" style={{ color: WA.sub }}>
            {lead.opted_out ? (
              <>
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> Este contato pediu para não receber mensagens.
              </>
            ) : (
              <>
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                {lead.last_inbound_at
                  ? "Passaram mais de 24h desde a última mensagem do cliente. Pelas regras do WhatsApp, você só pode escrever quando ele responder."
                  : "Aguardando o cliente responder. Pelas regras do WhatsApp, você só pode escrever depois da resposta dele."}
              </>
            )}
          </p>
        ) : (
          <>
            {rapidas && (
              <div className="mb-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
                {RESPOSTAS_RAPIDAS.map((r) => (
                  <button
                    key={r.label}
                    onClick={() => {
                      setTexto(r.texto);
                      setRapidas(false);
                    }}
                    className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm shadow-sm hover:bg-[#f5f6f6]"
                    style={{ color: "#008069" }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={enviar} className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setRapidas((v) => !v)}
                className="mb-1 rounded-full p-2 hover:bg-black/5"
                title="Respostas rápidas"
                aria-label="Respostas rápidas"
                aria-pressed={rapidas}
              >
                <Zap className="h-5 w-5" style={{ color: rapidas ? WA.verde : "#54656f" }} />
              </button>
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    enviar();
                  }
                }}
                rows={Math.min(5, Math.max(1, texto.split("\n").length))}
                placeholder="Digite uma mensagem"
                aria-label="Sua resposta"
                className="min-w-0 flex-1 resize-none rounded-lg bg-white px-3 py-2.5 text-[15px] outline-none placeholder:text-[#667781]"
              />
              <button
                type="submit"
                disabled={enviando || !texto.trim()}
                aria-label="Enviar"
                className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-opacity disabled:opacity-40"
                style={{ background: WA.verde }}
              >
                {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
              </button>
            </form>
          </>
        )}
      </footer>
    </>
  );
}

function Bolha({ m, cauda }: { m: Message; cauda: boolean }) {
  const minha = m.direction === "out";
  const cor = minha ? WA.minha : "#ffffff";
  return (
    <div className={`flex ${minha ? "justify-end" : "justify-start"} ${cauda ? "mt-2" : "mt-0.5"}`}>
      <div
        className={`relative max-w-[85%] rounded-lg px-2 pt-1.5 pb-1 text-[14.2px] leading-[19px] shadow-[0_1px_0.5px_rgba(11,20,26,.13)] sm:max-w-[65%] ${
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
        {m.kind === "template" && (
          <p className="mb-0.5 text-[11px] font-semibold" style={{ color: "#008069" }}>
            Primeira mensagem (modelo aprovado)
          </p>
        )}
        <span className="break-words whitespace-pre-wrap">{linkificar(m.body)}</span>
        {/* Espaço reservado para a hora não ficar por cima do texto */}
        <span className="inline-block w-[70px]" aria-hidden />
        <span
          className="absolute right-2 bottom-1 flex items-center gap-1 text-[11px]"
          style={{ color: WA.sub }}
        >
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

const AVATAR_CORES = ["#00a884", "#53bdeb", "#ff8f6b", "#a78bfa", "#f59e0b", "#06b6d4", "#ec4899", "#84cc16"];

function Avatar({ nome, pequeno }: { nome: string; pequeno?: boolean }) {
  const palavras = nome.split(/\s+/).filter((p) => p.length > 2);
  const iniciais = (palavras.length ? palavras : [nome])
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const cor = AVATAR_CORES[[...nome].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_CORES.length];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${
        pequeno ? "h-10 w-10 text-sm" : "h-12 w-12 text-base"
      }`}
      style={{ background: cor }}
    >
      {iniciais || "?"}
    </span>
  );
}

function linkificar(texto: string) {
  return texto.split(/(https?:\/\/\S+)/g).map((parte, i) =>
    /^https?:\/\//.test(parte) ? (
      <a key={i} href={parte} target="_blank" rel="noreferrer" className="text-[#027eb5] hover:underline">
        {parte}
      </a>
    ) : (
      parte
    ),
  );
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
