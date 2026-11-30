"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CircleDollarSign,
  Clock,
  Repeat,
  MessageCircleReply,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { InicioSkeleton } from "@/components/Skeleton";
import { Button, Notice, PageHeader } from "@/components/ui";
import { STATUS_INFO, type LeadStatus } from "@/lib/types";

interface Dados {
  mes: string;
  resumo: {
    faturamentoMes: number;
    fechadosMes: number;
    fechadosMesSemValor: number;
    ticketMedio: number | null;
    rendaMensal: number;
    assinantes: number;
    manutencoes: number;
    abordados: number;
    responderam: number;
    taxaResposta: number | null;
    prontosParaAbordar: number;
  };
  uso: { usadas: number; limite: number; restantes: number };
  funil: { etapa: string; qtd: number }[];
  dias: { dia: string; abordagens: number; respostas: number }[];
  nichos: { nicho: string; encontrados: number; abordados: number; responderam: number; fechados: number }[];
  precisaDeVoce: {
    id: string;
    nome: string;
    nicho: string;
    cidade: string;
    status: LeadStatus;
    naoLidas: number;
    quando: string;
  }[];
}

const real = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v % 1 ? 2 : 0 });
const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const nomeMes = (ym: string) =>
  new Date(`${ym}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });

function haQuanto(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

export default function Inicio() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [agenda, setAgenda] = useState<Agenda | null>(null);

  useEffect(() => {
    let vivo = true;
    const load = () => {
      fetch("/api/dashboard")
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error);
          if (vivo) {
            setDados(d);
            setErro("");
          }
        })
        .catch((e) => vivo && setErro((e as Error).message || "Não consegui carregar os números."));
      fetch("/api/agenda")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => vivo && d && setAgenda(d))
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 30000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  if (erro && !dados) {
    return (
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Início" subtitle="O resumo das suas vendas" />
        <Notice tone="red">{erro}</Notice>
      </div>
    );
  }

  if (!dados) {
    return <InicioSkeleton />;
  }

  const { resumo, uso } = dados;
  const vazio = dados.funil[0].qtd === 0;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Início" subtitle={`Como estão suas vendas em ${nomeMes(dados.mes)}`}>
        <Link href="/buscar">
          <Button size="lg">
            <Search className="h-5 w-5" /> Buscar clientes
          </Button>
        </Link>
      </PageHeader>

      {vazio ? (
        <PrimeirosPassos />
      ) : (
        <div className="space-y-5">
          {resumo.prontosParaAbordar > 0 && uso.restantes > 0 && (
            <Link
              href="/quadro"
              className="flex items-center gap-3 rounded-2xl border border-brand/25 bg-brand-soft px-4 py-3 text-sm text-brand-strong transition-colors hover:border-brand/50"
            >
              <Sparkles className="h-5 w-5 shrink-0" />
              <span className="flex-1">
                <strong>{resumo.prontosParaAbordar}</strong>{" "}
                {resumo.prontosParaAbordar === 1 ? "cliente está pronto" : "clientes estão prontos"} para receber a
                primeira mensagem. Hoje ainda dá para abordar {uso.restantes}.
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          )}

          {agenda && <CartaoAgenda agenda={agenda} />}

          {/* Números principais */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="col-span-2 flex flex-col justify-between rounded-2xl bg-brand p-5 text-white shadow-[0_6px_20px_rgba(15,92,56,.25)] lg:col-span-1">
              <div className="flex items-center gap-2 text-sm font-medium text-white/85">
                <CircleDollarSign className="h-4 w-4" /> Faturamento do mês
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{real(resumo.faturamentoMes)}</div>
              <div className="mt-2 text-xs text-white/80">
                {resumo.fechadosMes
                  ? `${resumo.fechadosMes} ${resumo.fechadosMes > 1 ? "contratos" : "contrato"} no mês` +
                    (resumo.fechadosMesSemValor ? ` · ${resumo.fechadosMesSemValor} sem valor anotado` : "")
                  : "Entradas e vendas à vista. Feche o primeiro contrato!"}
              </div>
            </div>
            <Kpi
              icone={<Repeat className="h-4 w-4" />}
              titulo="Renda mensal"
              valor={real(resumo.rendaMensal)}
              detalhe={
                resumo.assinantes || resumo.manutencoes
                  ? [
                      resumo.assinantes && `${resumo.assinantes} ${resumo.assinantes > 1 ? "assinaturas" : "assinatura"}`,
                      resumo.manutencoes && `${resumo.manutencoes} ${resumo.manutencoes > 1 ? "manutenções" : "manutenção"}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Entra todo mês, de assinaturas e manutenções"
              }
            />
            <Kpi
              icone={<MessageCircleReply className="h-4 w-4" />}
              titulo="Taxa de resposta"
              valor={pct(resumo.taxaResposta)}
              detalhe={`${resumo.responderam} de ${resumo.abordados} abordados`}
            />
            <div className="col-span-2 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:col-span-1">
              <div className="flex items-center gap-2 text-sm font-medium text-muted">
                <Send className="h-4 w-4 text-brand" /> Abordagens hoje
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight">
                {uso.usadas}
                <span className="text-lg font-semibold text-muted">/{uso.limite}</span>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-brand-soft"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={uso.limite}
                aria-valuenow={uso.usadas}
                aria-label="Abordagens usadas hoje"
              >
                <div
                  className="h-full rounded-full bg-brand transition-[width]"
                  style={{ width: `${Math.min(100, (uso.usadas / Math.max(1, uso.limite)) * 100)}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-muted">
                {uso.restantes > 0 ? `Ainda pode mandar ${uso.restantes}` : "Limite de hoje atingido"}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Cartao titulo="Últimos 14 dias" subtitulo="Primeiras mensagens enviadas e clientes que responderam" className="lg:col-span-2">
              <GraficoDias dias={dados.dias} />
            </Cartao>
            <Cartao
              titulo="Precisa de você"
              subtitulo="Mensagens novas e clientes interessados"
              acao={
                <Link href="/conversas" className="text-sm font-semibold whitespace-nowrap text-brand hover:underline">
                  Ver todas
                </Link>
              }
            >
              <PrecisaDeVoce itens={dados.precisaDeVoce} />
            </Cartao>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Cartao titulo="Funil de vendas" subtitulo="Quantos chegam em cada etapa, desde o começo">
              <Funil etapas={dados.funil} />
            </Cartao>
            <Cartao titulo="Por nicho" subtitulo="Qual tipo de negócio responde e fecha mais">
              <Nichos linhas={dados.nichos} />
            </Cartao>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({
  icone,
  titulo,
  valor,
  detalhe,
  alerta,
}: {
  icone: React.ReactNode;
  titulo: string;
  valor: string;
  detalhe: string;
  alerta?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        <span className="text-brand">{icone}</span> {titulo}
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight">{valor}</div>
      <div className={`mt-2 text-xs ${alerta ? "font-semibold text-warn" : "text-muted"}`}>{detalhe}</div>
    </div>
  );
}

function Cartao({
  titulo,
  subtitulo,
  acao,
  className = "",
  children,
}: {
  titulo: string;
  subtitulo: string;
  acao?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{titulo}</h2>
          <p className="text-xs text-muted">{subtitulo}</p>
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/* ---------- gráfico de barras: abordagens x respostas por dia ---------- */

const COR_ABORDAGENS = "#157347";
const COR_RESPOSTAS = "#f2a600";

function GraficoDias({ dias }: { dias: Dados["dias"] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const maior = Math.max(1, ...dias.flatMap((d) => [d.abordagens, d.respostas]));
  // Escala "redonda" para as linhas de grade.
  const passo = maior <= 4 ? 1 : maior <= 10 ? 2 : maior <= 25 ? 5 : Math.ceil(maior / 50) * 10;
  const topo = Math.ceil(maior / passo) * passo;
  const linhas = Array.from({ length: topo / passo + 1 }, (_, i) => i * passo).reverse();
  const totalA = dias.reduce((t, d) => t + d.abordagens, 0);
  const totalR = dias.reduce((t, d) => t + d.respostas, 0);
  const rotulo = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COR_ABORDAGENS }} />
          Abordagens <strong className="text-ink">{totalA}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COR_RESPOSTAS }} />
          Responderam <strong className="text-ink">{totalR}</strong>
        </span>
      </div>

      <div className="relative flex h-52 gap-2 lg:h-72">
        {/* Eixo Y */}
        <div className="flex flex-col justify-between pb-6 text-right text-[11px] text-muted tabular-nums">
          {linhas.map((v) => (
            <span key={v} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {v}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Grade */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {linhas.map((v) => (
              <div key={v} className={`border-t ${v === 0 ? "border-line" : "border-dashed border-line/70"}`} />
            ))}
          </div>

          {/* Barras */}
          <div className="absolute inset-0 flex">
            {dias.map((d, i) => (
              <div
                key={d.dia}
                className="relative flex min-w-0 flex-1 flex-col"
                onMouseEnter={() => setFoco(i)}
                onMouseLeave={() => setFoco(null)}
                onTouchStart={() => setFoco(i)}
              >
                <div className={`flex flex-1 items-end justify-center gap-[2px] rounded-t-md ${foco === i ? "bg-brand-soft/70" : ""}`}>
                  <Barra valor={d.abordagens} topo={topo} cor={COR_ABORDAGENS} />
                  <Barra valor={d.respostas} topo={topo} cor={COR_RESPOSTAS} />
                </div>
                <div
                  className={`h-6 pt-1.5 text-center text-[10px] whitespace-nowrap tabular-nums ${
                    foco === i ? "font-semibold text-ink" : "text-muted"
                  } ${i % 2 === (dias.length - 1) % 2 ? "" : "max-sm:invisible"}`}
                >
                  {rotulo(d.dia)}
                </div>

                {foco === i && (
                  <div
                    className={`pointer-events-none absolute bottom-full z-10 mb-1 w-40 rounded-xl border border-line bg-surface p-2.5 text-xs shadow-lg ${
                      i < 3 ? "left-0" : i > dias.length - 4 ? "right-0" : "left-1/2 -translate-x-1/2"
                    }`}
                    role="tooltip"
                  >
                    <div className="mb-1 font-semibold">
                      {new Date(`${d.dia}T12:00:00`).toLocaleDateString("pt-BR", {
                        weekday: "short",
                        day: "2-digit",
                        month: "2-digit",
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 text-muted">
                      <span className="h-2 w-2 rounded-sm" style={{ background: COR_ABORDAGENS }} /> Abordagens
                      <strong className="ml-auto text-ink">{d.abordagens}</strong>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted">
                      <span className="h-2 w-2 rounded-sm" style={{ background: COR_RESPOSTAS }} /> Responderam
                      <strong className="ml-auto text-ink">{d.respostas}</strong>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {totalA === 0 && totalR === 0 && (
        <p className="mt-2 text-center text-xs text-muted">Nenhuma mensagem nesses dias ainda.</p>
      )}

      {/* Mesma informação em tabela, para leitores de tela */}
      <table className="sr-only">
        <caption>Abordagens e respostas por dia</caption>
        <thead>
          <tr>
            <th>Dia</th>
            <th>Abordagens</th>
            <th>Responderam</th>
          </tr>
        </thead>
        <tbody>
          {dias.map((d) => (
            <tr key={d.dia}>
              <td>{rotulo(d.dia)}</td>
              <td>{d.abordagens}</td>
              <td>{d.respostas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Barra({ valor, topo, cor }: { valor: number; topo: number; cor: string }) {
  return (
    <div
      className="w-full max-w-2.5 rounded-t-[4px] transition-[height] duration-300"
      style={{ height: valor ? `${(valor / topo) * 100}%` : 0, background: cor }}
    />
  );
}

/* ---------- funil ---------- */

function Funil({ etapas }: { etapas: Dados["funil"] }) {
  const base = Math.max(1, etapas[0].qtd);
  return (
    <ol className="space-y-3">
      {etapas.map((e, i) => {
        const anterior = i > 0 ? etapas[i - 1].qtd : null;
        const conversao = anterior ? e.qtd / anterior : null;
        return (
          <li key={e.etapa}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{e.etapa}</span>
              <span className="text-muted">
                {i > 0 && anterior ? <span className="mr-2 text-xs">{pct(conversao)} da etapa anterior</span> : null}
                <strong className="text-ink tabular-nums">{e.qtd}</strong>
              </span>
            </div>
            <div className="h-3 rounded-full bg-brand-soft">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: e.qtd ? `max(${(e.qtd / base) * 100}%, 12px)` : 0,
                  background: i === etapas.length - 1 ? "#0f5c38" : "#157347",
                }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- nichos ---------- */

function Nichos({ linhas }: { linhas: Dados["nichos"] }) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[340px] text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="px-1 pb-2 font-medium">Nicho</th>
            <th className="px-1 pb-2 text-right font-medium">Achados</th>
            <th className="px-1 pb-2 text-right font-medium">Abordados</th>
            <th className="px-1 pb-2 text-right font-medium">Resposta</th>
            <th className="px-1 pb-2 text-right font-medium">Fechados</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((n) => {
            const taxa = n.abordados ? n.responderam / n.abordados : null;
            return (
              <tr key={n.nicho} className="border-t border-line">
                <td className="px-1 py-2.5 font-medium">{n.nicho}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{n.encontrados}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{n.abordados}</td>
                <td className="px-1 py-2.5 text-right">
                  <span className="inline-flex items-center justify-end gap-2">
                    <span className="hidden h-1.5 w-12 rounded-full bg-brand-soft sm:block">
                      <span
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${Math.round((taxa ?? 0) * 100)}%` }}
                      />
                    </span>
                    <span className="w-9 tabular-nums">{pct(taxa)}</span>
                  </span>
                </td>
                <td className="px-1 py-2.5 text-right font-semibold tabular-nums">{n.fechados}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- precisa de você ---------- */

function PrecisaDeVoce({ itens }: { itens: Dados["precisaDeVoce"] }) {
  if (!itens.length) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Bell className="h-5 w-5" />
        </span>
        Tudo em dia. Quando alguém responder, aparece aqui.
      </div>
    );
  }
  return (
    <ul className="-mx-2">
      {itens.map((l) => (
        <li key={l.id}>
          <Link
            href={`/conversas?lead=${l.id}`}
            className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-brand-soft"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">
              {l.nome.trim().charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.nome}</span>
              <span className="block truncate text-xs text-muted">
                {l.naoLidas > 0
                  ? `${l.naoLidas} ${l.naoLidas === 1 ? "mensagem nova" : "mensagens novas"}`
                  : STATUS_INFO[l.status].label}{" "}
                · {haQuanto(l.quando)}
              </span>
            </span>
            {l.naoLidas > 0 ? (
              <span className="min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 font-bold text-white">
                {l.naoLidas}
              </span>
            ) : (
              <span className="rounded-full bg-[#fff1cc] px-2 py-0.5 text-[11px] font-semibold text-[#8a6100]">
                Interessado
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------- sem nenhum lead ainda ---------- */

function PrimeirosPassos() {
  const passos = [
    { n: 1, titulo: "Busque clientes", texto: "Escolha o tipo de negócio e a cidade. O Radar mostra quem não tem site.", href: "/buscar" },
    { n: 2, titulo: "Aborde pelo WhatsApp", texto: "No Quadro, mande a primeira mensagem com um clique.", href: "/quadro" },
    { n: 3, titulo: "Responda e feche", texto: "As respostas chegam em Conversas. Aqui você acompanha os resultados.", href: "/conversas" },
  ];
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-bold">Bem-vindo ao Radar Leads</h2>
      <p className="mt-1 text-muted">Seus números aparecem aqui assim que você salvar os primeiros clientes.</p>
      <ol className="mt-6 grid gap-3 md:grid-cols-3">
        {passos.map((p) => (
          <li key={p.n}>
            <Link
              href={p.href}
              className="flex h-full flex-col rounded-xl border border-line p-4 transition-colors hover:border-brand hover:bg-brand-soft"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                {p.n}
              </span>
              <span className="mt-3 font-semibold">{p.titulo}</span>
              <span className="mt-1 text-sm text-muted">{p.texto}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- abordagens automáticas ---------- */

interface Agenda {
  situacao: "desligado" | "fila_vazia" | "fora_do_horario" | "limite_do_dia" | "aguardando" | "enviando";
  fila: number;
  proxima: string | null;
  uso: { usadas: number; limite: number; aquecimento: { semana: number; teto: number } | null };
}

function quandoCurto(iso: string) {
  // Os horários do agendamento são de Brasília.
  const tz = { timeZone: "America/Sao_Paulo" } as const;
  const d = new Date(iso);
  const h = d.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" });
  if (d.toLocaleDateString("pt-BR", tz) === new Date().toLocaleDateString("pt-BR", tz)) return `às ${h}`;
  return `${d.toLocaleDateString("pt-BR", { ...tz, weekday: "long" })} às ${h}`;
}

function CartaoAgenda({ agenda }: { agenda: Agenda }) {
  const ligado = agenda.situacao !== "desligado";
  const titulo: Record<Agenda["situacao"], string> = {
    desligado: "Abordagens automáticas desligadas",
    fila_vazia: "Fila vazia",
    fora_do_horario: "Fora do horário",
    limite_do_dia: "Limite de hoje atingido",
    aguardando: "Abordando sozinho",
    enviando: "Abordando sozinho",
  };
  const detalhe =
    agenda.situacao === "desligado"
      ? "Ligue em Configurações para o painel mandar as primeiras mensagens no horário comercial."
      : agenda.situacao === "fila_vazia"
        ? "Coloque clientes na fila pelo Quadro, na coluna Novo."
        : agenda.situacao === "aguardando" && agenda.proxima
          ? `${agenda.fila} na fila. Próxima mensagem ${quandoCurto(agenda.proxima)}.`
          : agenda.situacao === "enviando"
            ? `${agenda.fila} na fila. Mandando a próxima agora.`
            : `${agenda.fila} na fila. Volta ${agenda.proxima ? quandoCurto(agenda.proxima) : "no próximo horário"}.`;
  return (
    <Link
      href={agenda.situacao === "desligado" ? "/configuracoes" : "/quadro"}
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors ${
        ligado ? "border-line bg-surface hover:border-brand/40" : "border-dashed border-line bg-surface/60 hover:border-brand/40"
      }`}
    >
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          ligado ? "bg-brand-soft text-brand" : "bg-black/5 text-muted"
        }`}
      >
        <Clock className="h-5 w-5" />
        {(agenda.situacao === "aguardando" || agenda.situacao === "enviando") && (
          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-brand ring-2 ring-surface" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo[agenda.situacao]}</span>
        <span className="block text-muted">
          {detalhe}
          {ligado && agenda.uso.aquecimento && (
            <> Número em aquecimento (semana {agenda.uso.aquecimento.semana}): até {agenda.uso.aquecimento.teto} por dia.</>
          )}
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}
