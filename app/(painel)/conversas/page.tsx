"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, CheckCheck, Clock, Loader2, MessageCircle, Send, UserRound } from "lucide-react";
import { Badge, Button, Notice } from "@/components/ui";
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

  return (
    <div className="mx-auto flex h-[calc(100dvh-11rem)] max-w-6xl flex-col md:h-[calc(100dvh-4rem)]">
      <div className={`mb-4 ${selecionado ? "hidden md:block" : ""}`}>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Conversas</h1>
        <p className="mt-1 text-muted">Tudo o que os clientes responderam no WhatsApp, num lugar só.</p>
      </div>

      {modo === "simulador" && (
        <div className={`mb-4 ${selecionado ? "hidden md:block" : ""}`}>
          <Notice>
            <strong>Modo simulador.</strong> Nenhuma mensagem sai de verdade. Abra uma conversa e use a caixa amarela
            para responder como se fosse o cliente.
          </Notice>
        </div>
      )}

      {error && (
        <div className="mb-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}

      {lista === null && !error && (
        <div className="flex items-center gap-2 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" /> Carregando...
        </div>
      )}

      {lista?.length === 0 && (
        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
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
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
          <ul
            className={`w-full shrink-0 overflow-y-auto border-line md:block md:w-80 md:border-r ${
              selecionado ? "hidden" : "block"
            }`}
          >
            {lista.map((c) => (
              <li key={c.lead.id}>
                <button
                  onClick={() => abrir(c.lead.id)}
                  className={`flex w-full gap-3 border-b border-line px-4 py-3 text-left transition-colors ${
                    selecionado === c.lead.id ? "bg-brand-soft" : "hover:bg-bg"
                  }`}
                >
                  <Avatar nome={c.lead.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${c.lead.unread ? "font-bold" : "font-semibold"}`}>{c.lead.name}</span>
                      {c.ultima && <span className="shrink-0 text-xs text-muted">{quando(c.ultima.created_at)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={`truncate text-sm ${c.lead.unread ? "text-ink" : "text-muted"}`}>
                        {c.ultima?.direction === "out" && "Você: "}
                        {c.ultima?.body.split("\n")[0]}
                      </span>
                      {c.lead.unread > 0 && (
                        <span className="ml-auto min-w-5 shrink-0 rounded-full bg-brand px-1.5 text-center text-xs leading-5 font-bold text-white">
                          {c.lead.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className={`min-w-0 flex-1 flex-col ${selecionado ? "flex" : "hidden md:flex"}`}>
            {selecionado ? (
              <Chat key={selecionado} leadId={selecionado} modo={modo} onVoltar={() => abrir(null)} onChange={loadLista} />
            ) : (
              <div className="m-auto max-w-xs p-8 text-center text-muted">
                <MessageCircle className="mx-auto h-10 w-10" />
                <p className="mt-3">Escolha uma conversa à esquerda.</p>
              </div>
            )}
          </div>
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
      <div className="m-auto flex items-center gap-2 text-muted">
        {erro || (
          <>
            <Loader2 className="h-5 w-5 animate-spin" /> Carregando...
          </>
        )}
      </div>
    );
  }

  const bloqueado = lead.opted_out || !janela;

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button onClick={onVoltar} className="-ml-1 rounded-lg p-1 text-muted hover:bg-bg md:hidden" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar nome={lead.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{lead.name}</p>
          <p className="truncate text-xs text-muted">
            {lead.phone} · {lead.niche} · {lead.city}
          </p>
        </div>
        <Badge tone={lead.status === "interessado" || lead.status === "fechado" ? "green" : lead.status === "descartado" ? "red" : "blue"}>
          {STATUS_INFO[lead.status].label}
        </Badge>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto bg-bg px-4 py-4">
        {msgs.map((m) => (
          <Bolha key={m.id} m={m} />
        ))}
        <div ref={fim} />
      </div>

      {modo === "simulador" && !lead.opted_out && (
        <div className="border-t border-amber-200 bg-warn-soft px-4 py-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-warn">
            <UserRound className="h-3.5 w-3.5" /> Simulador: responda como se fosse o cliente
          </p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {SIMULAR.map((t) => (
              <button
                key={t}
                onClick={() => simular(t)}
                className="rounded-full border border-amber-300 bg-white/70 px-3 py-1 text-xs text-warn hover:bg-white"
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
              className="h-10 min-w-0 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-sm outline-none focus:border-warn"
            />
            <Button type="submit" variant="secondary" disabled={!sim.trim()}>
              Cliente envia
            </Button>
          </form>
        </div>
      )}

      <div className="border-t border-line px-4 py-3">
        {erro && <p className="mb-2 text-sm text-danger">{erro}</p>}
        {lead.opted_out ? (
          <p className="flex items-center gap-2 text-sm text-danger">
            <AlertCircle className="h-4 w-4" /> Este contato pediu para não receber mensagens.
          </p>
        ) : !janela ? (
          <p className="flex items-start gap-2 text-sm text-muted">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            {lead.last_inbound_at
              ? "Passaram mais de 24h desde a última mensagem do cliente. Pelas regras do WhatsApp, você só pode escrever de novo quando ele responder."
              : "Esperando o cliente responder. Pelas regras do WhatsApp, você só pode escrever depois que ele responder a primeira mensagem."}
          </p>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {RESPOSTAS_RAPIDAS.map((r) => (
                <button
                  key={r.label}
                  onClick={() => setTexto(r.texto)}
                  className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand"
                >
                  {r.label}
                </button>
              ))}
            </div>
            <form onSubmit={enviar} className="flex items-end gap-2">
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
                placeholder="Escreva sua resposta..."
                aria-label="Sua resposta"
                className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <Button type="submit" disabled={bloqueado || enviando || !texto.trim()} aria-label="Enviar" className="!px-3">
                {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </form>
          </>
        )}
      </div>
    </>
  );
}

function Bolha({ m }: { m: Message }) {
  const minha = m.direction === "out";
  return (
    <div className={`flex ${minha ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:max-w-[70%] ${
          minha ? "rounded-br-md bg-brand-soft text-ink" : "rounded-bl-md bg-surface"
        }`}
      >
        {m.kind === "template" && (
          <p className="mb-1 text-[11px] font-semibold tracking-wide text-brand uppercase">Primeira mensagem</p>
        )}
        <p className="break-words whitespace-pre-wrap">{linkificar(m.body)}</p>
        <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
          {hora(m.created_at)}
          {minha && <Tique status={m.status} />}
        </p>
        {m.status === "failed" && <p className="mt-1 text-xs text-danger">Não entregue{m.error ? `: ${m.error}` : ""}</p>}
      </div>
    </div>
  );
}

function Tique({ status }: { status: Message["status"] }) {
  if (status === "failed") return <AlertCircle className="h-3.5 w-3.5 text-danger" aria-label="Falhou" />;
  if (status === "read") return <CheckCheck className="h-3.5 w-3.5 text-info" aria-label="Lida" />;
  if (status === "delivered") return <CheckCheck className="h-3.5 w-3.5" aria-label="Entregue" />;
  return <Check className="h-3.5 w-3.5" aria-label="Enviada" />;
}

function Avatar({ nome }: { nome: string }) {
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-Z]/.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">
      {iniciais || "?"}
    </span>
  );
}

function linkificar(texto: string) {
  return texto.split(/(https?:\/\/\S+)/g).map((parte, i) =>
    /^https?:\/\//.test(parte) ? (
      <a key={i} href={parte} target="_blank" rel="noreferrer" className="text-info underline">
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

function quando(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  if (d.toDateString() === hoje.toDateString()) return hora(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
