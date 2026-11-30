"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Gauge,
  BellRing,
  Bot,
  Check,
  Clock,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Plug,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Send,
  Trash2,
  UserRound,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import { ConfiguracoesSkeleton } from "@/components/Skeleton";
import { Button, Notice, PageHeader } from "@/components/ui";
import { CONFIG_PADRAO, DIAS_SEMANA, LIMITE_MAXIMO, VARIAVEIS, precoRedesenho, preencher, reais, type Config, type Plano } from "@/lib/config";
import { CRITERIOS, PESOS_PADRAO, faixa, notaDoLead } from "@/lib/potencial";
import type { Aviso, PlaceResult } from "@/lib/types";
import { atualizarCacheConfig } from "@/lib/useConfig";

interface Conexoes {
  google: boolean;
  whatsapp: "meta" | "simulador";
  modelo: string;
  webhook: boolean;
  webhookProtegido: boolean;
  banco: "supabase" | "arquivo";
  senha: boolean;
  agente: "claude" | "demonstracao";
  modeloIa: string;
}

/** Negócio de exemplo para a prévia das mensagens. */
const EXEMPLO = { name: "Pizzaria Bella Massa", niche: "Pizzaria" };

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function Configuracoes() {
  const [salvo, setSalvo] = useState<Config | null>(null);
  const [form, setForm] = useState<Config | null>(null);
  const [conexoes, setConexoes] = useState<Conexoes | null>(null);
  const [usoGoogle, setUsoGoogle] = useState<{ mes: string; chamadas: number } | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/configuracoes")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setSalvo(d.config);
        setForm(d.config);
        setConexoes(d.conexoes);
        setUsoGoogle(d.usoGoogle ?? null);
      })
      .catch((e: Error) => setErro(e.message || "Não consegui carregar as configurações."));
  }, []);

  const mudou = !!form && !!salvo && !igual(form, salvo);

  // Avisa antes de sair da página com alterações não salvas.
  useEffect(() => {
    if (!mudou) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [mudou]);

  function set<K extends keyof Config>(campo: K, valor: Config[K]) {
    setForm((f) => (f ? { ...f, [campo]: valor } : f));
    setOk(false);
  }

  async function salvar() {
    if (!form) return;
    setSalvando(true);
    setErro("");
    try {
      const r = await fetch("/api/configuracoes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSalvo(d.config);
      setForm(d.config);
      atualizarCacheConfig(d.config);
      setOk(true);
    } catch (e) {
      setErro((e as Error).message || "Não consegui salvar.");
    } finally {
      setSalvando(false);
    }
  }

  if (!form) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Configurações" subtitle="Seus dados, as mensagens que o Radar manda e os limites do WhatsApp" />
        {erro ? (
          <Notice tone="red">{erro}</Notice>
        ) : (
          <ConfiguracoesSkeleton />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Configurações" subtitle="Seus dados, as mensagens que o Radar manda e os limites do WhatsApp" />

      <div className="space-y-5">
        <Secao icone={<UserRound className="h-5 w-5" />} titulo="Seus dados" texto="Aparecem nas mensagens no lugar das palavras entre chaves.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Seu nome" ajuda="Usado em {seu_nome}. Opcional.">
              <input
                value={form.seu_nome}
                onChange={(e) => set("seu_nome", e.target.value)}
                placeholder="Ex: Heitor"
                className={INPUT}
              />
            </Campo>
            <Campo rotulo="Link do portfólio" ajuda="Usado em {portfolio}.">
              <div className="flex gap-2">
                <input
                  value={form.portfolio_url}
                  onChange={(e) => set("portfolio_url", e.target.value)}
                  placeholder="https://..."
                  inputMode="url"
                  className={`${INPUT} min-w-0 flex-1`}
                />
                {form.portfolio_url && (
                  <a
                    href={form.portfolio_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:border-brand hover:text-brand"
                    title="Abrir portfólio"
                    aria-label="Abrir portfólio"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </Campo>
          </div>
        </Secao>

        <SecaoPlanos form={form} set={set} />

        <Secao
          icone={<Bot className="h-5 w-5" />}
          titulo="Agente de IA"
          texto="Responde os clientes sozinho, explica como você trabalha, manda o portfólio e passa a faixa de preço. Quando o cliente quer fechar, ele te chama."
        >
          <div className="flex items-start gap-4 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{form.agente_ativo ? "Ligado" : "Desligado"}</p>
              <p className="text-sm text-muted">
                {form.agente_ativo
                  ? "Responde toda mensagem nova de cliente. Para parar só em uma conversa, use o botão IA dentro dela."
                  : "Nenhuma resposta automática. Você responde tudo pela tela Conversas."}
              </p>
            </div>
            <Interruptor ligado={form.agente_ativo} onChange={(v) => set("agente_ativo", v)} rotulo="Agente de IA" />
          </div>

          {conexoes?.agente === "demonstracao" && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-info-soft p-3 text-sm text-info">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Modo demonstração.</strong> Sem a chave ANTHROPIC_API_KEY, o agente responde com as suas respostas
                rápidas quando reconhece a pergunta (preço, portfólio, quero fechar). Serve para ver o fluxo. Com a chave,
                ele conversa de verdade.
              </span>
            </p>
          )}

          <div className="mt-5">
            <span className="mb-1 block text-sm font-semibold">O que o agente precisa saber sobre você</span>
            <p className="mb-2 text-xs text-muted">
              Como você trabalha, prazos, formas de pagamento, o que está incluso em cada tipo de site. Ele só fala o que
              estiver aqui, no portfólio e nos preços acima. O que não souber, ele passa para você.
            </p>
            <textarea
              value={form.agente_instrucoes}
              onChange={(e) => set("agente_instrucoes", e.target.value)}
              rows={7}
              placeholder="Ex: Prazo: landing page em até 5 dias úteis. Pagamento: 50% no início e 50% na entrega, por Pix. Inclui domínio por 1 ano."
              aria-label="Informações para o agente"
              className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>

          <ul className="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-2">
            {[
              "Te chama quando o cliente quer fechar ou pede orçamento exato",
              "Nunca dá desconto nem fecha valor: isso fica com você",
              "Se você responder uma conversa, ele para naquela conversa",
              "Se perguntarem, diz que é seu assistente virtual",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {t}
              </li>
            ))}
          </ul>
        </Secao>

        <SecaoFollowup form={form} set={set} />

        <SecaoNota form={form} set={set} />

        <SecaoAviso form={form} set={set} mudou={mudou} />

        <Secao icone={<Send className="h-5 w-5" />} titulo="Limite de abordagens" texto="Quantas primeiras mensagens podem sair por dia.">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border border-line bg-bg focus-within:border-brand">
              <button
                type="button"
                onClick={() => set("limite_diario", Math.max(1, form.limite_diario - 1))}
                className="h-11 w-11 text-xl font-semibold text-muted hover:text-ink"
                aria-label="Diminuir"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={LIMITE_MAXIMO}
                value={form.limite_diario}
                onChange={(e) => set("limite_diario", Number(e.target.value))}
                className="h-11 w-16 bg-transparent text-center text-lg font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                aria-label="Abordagens por dia"
              />
              <button
                type="button"
                onClick={() => set("limite_diario", Math.min(LIMITE_MAXIMO, form.limite_diario + 1))}
                className="h-11 w-11 text-xl font-semibold text-muted hover:text-ink"
                aria-label="Aumentar"
              >
                +
              </button>
            </div>
            <span className="text-sm text-muted">por dia</span>
            <div className="flex gap-1.5">
              {[10, 20, 50].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => set("limite_diario", n)}
                  className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
                    form.limite_diario === n ? "border-brand bg-brand-soft text-brand-strong" : "border-line hover:border-brand"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex items-start gap-4 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Aquecimento de número novo</p>
              <p className="text-sm text-muted">
                Na 1ª semana o painel manda no máximo 10 por dia e na 2ª no máximo 20, mesmo que o limite acima seja
                maior. Mandar muito de uma vez com número novo faz o WhatsApp bloquear.
              </p>
            </div>
            <Interruptor ligado={form.aquecimento} onChange={(v) => set("aquecimento", v)} rotulo="Aquecimento de número novo" />
          </div>
        </Secao>

        <SecaoLimiteGoogle form={form} set={set} uso={usoGoogle} ligado={!!conexoes?.google} />

        <Secao
          icone={<Clock className="h-5 w-5" />}
          titulo="Abordagens automáticas"
          texto="O painel manda as primeiras mensagens da fila sozinho, uma de cada vez, só no horário que você escolher."
        >
          <div className="flex items-start gap-4 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{form.agendamento_ativo ? "Ligado" : "Desligado"}</p>
              <p className="text-sm text-muted">
                Para escolher quem vai receber, abra o Quadro e use "Colocar na fila automática" na coluna Novo.
              </p>
            </div>
            <Interruptor
              ligado={form.agendamento_ativo}
              onChange={(v) => set("agendamento_ativo", v)}
              rotulo="Abordagens automáticas"
            />
          </div>

          <div className={`mt-5 space-y-5 ${form.agendamento_ativo ? "" : "opacity-60"}`}>
            <div>
              <span className="mb-2 block text-sm font-semibold">Dias da semana</span>
              <div className="flex flex-wrap gap-1.5">
                {DIAS_SEMANA.map((nome, d) => {
                  const ativo = form.agenda_dias.includes(d);
                  return (
                    <button
                      key={nome}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() =>
                        set(
                          "agenda_dias",
                          ativo ? form.agenda_dias.filter((x) => x !== d) : [...form.agenda_dias, d].sort(),
                        )
                      }
                      className={`h-10 w-12 rounded-xl border text-sm font-semibold transition-colors ${
                        ativo ? "border-brand bg-brand text-white" : "border-line text-muted hover:border-brand"
                      }`}
                    >
                      {nome}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Horário" ajuda="Horário de Brasília.">
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={form.agenda_inicio}
                    onChange={(e) => set("agenda_inicio", e.target.value)}
                    className={INPUT}
                    aria-label="Começa às"
                  />
                  <span className="text-sm text-muted">até</span>
                  <input
                    type="time"
                    value={form.agenda_fim}
                    onChange={(e) => set("agenda_fim", e.target.value)}
                    className={INPUT}
                    aria-label="Termina às"
                  />
                </div>
              </Campo>
              <Campo rotulo="Intervalo entre mensagens" ajuda="Sorteado a cada envio, para não parecer robô.">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={form.intervalo_min}
                    onChange={(e) => set("intervalo_min", Number(e.target.value))}
                    className={INPUT}
                    aria-label="Intervalo mínimo em minutos"
                  />
                  <span className="text-sm text-muted">a</span>
                  <input
                    type="number"
                    min={1}
                    value={form.intervalo_max}
                    onChange={(e) => set("intervalo_max", Number(e.target.value))}
                    className={INPUT}
                    aria-label="Intervalo máximo em minutos"
                  />
                  <span className="text-sm text-muted">min</span>
                </div>
              </Campo>
            </div>

            <p className="rounded-xl bg-bg p-3 text-sm text-muted">
              <strong className="text-ink">Como as mensagens saem:</strong> enquanto o painel estiver aberto em algum
              lugar (computador ou celular), ele confere a cada minuto se é hora de mandar a próxima. Para funcionar com o
              painel fechado, depois de publicar na Vercel cadastre o endereço{" "}
              <code className="rounded bg-surface px-1 text-xs">/api/agenda/cron?chave=SEU_CRON_SECRET</code> num serviço
              grátis como o cron-job.org, rodando a cada minuto.
            </p>
          </div>
        </Secao>

        <Secao
          icone={<MessageSquareText className="h-5 w-5" />}
          titulo="Mensagens"
          texto="Clique numa palavra entre chaves para colocá-la no texto. A prévia mostra como o cliente vai ler."
        >
          <div className="space-y-6">
            <CampoMensagem
              rotulo="Primeira mensagem (enviada por você)"
              ajuda='Usada no botão "abrir no meu WhatsApp e mandar na mão" do Quadro.'
              valor={form.mensagem_manual}
              padrao={CONFIG_PADRAO.mensagem_manual}
              onChange={(v) => set("mensagem_manual", v)}
              config={form}
            />
            <CampoMensagem
              rotulo="Texto do modelo aprovado na Meta"
              ajuda="Cópia do texto do modelo que você cadastrou na Meta, com {negocio} no lugar de {{1}}. Serve para o histórico mostrar o que o cliente recebeu."
              aviso="Mudar aqui não muda a mensagem que sai. Para isso, edite o modelo no painel da Meta e copie o texto para cá."
              valor={form.texto_modelo}
              padrao={CONFIG_PADRAO.texto_modelo}
              onChange={(v) => set("texto_modelo", v)}
              config={form}
            />
            <CampoMensagem
              rotulo="Resposta para quem pede para sair"
              ajuda="Enviada sozinha quando o cliente responde SAIR, PARAR ou parecido."
              valor={form.mensagem_opt_out}
              padrao={CONFIG_PADRAO.mensagem_opt_out}
              onChange={(v) => set("mensagem_opt_out", v)}
              config={form}
            />
          </div>
        </Secao>

        <Secao
          icone={<Zap className="h-5 w-5" />}
          titulo="Respostas rápidas"
          texto="Aparecem no botão de clipe da tela Conversas, para responder com um clique."
        >
          <RespostasRapidas
            itens={form.respostas_rapidas}
            onChange={(v) => set("respostas_rapidas", v)}
            config={form}
          />
        </Secao>

        {conexoes && (
          <Secao icone={<Plug className="h-5 w-5" />} titulo="Conexões" texto="O que já está ligado. Para mudar, edite o arquivo .env.local e reinicie o painel.">
            <ul className="divide-y divide-line">
              <Conexao
                ligado={conexoes.whatsapp === "meta"}
                titulo="WhatsApp (API oficial)"
                sim={`Conectado. Modelo da primeira mensagem: ${conexoes.modelo}`}
                nao="Modo simulador: nada sai de verdade. Preencha WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID."
              />
              {conexoes.whatsapp === "meta" && (
                <Conexao
                  ligado={conexoes.webhook && conexoes.webhookProtegido}
                  titulo="Receber respostas (webhook)"
                  sim="Configurado e protegido."
                  nao={
                    conexoes.webhook
                      ? "Funciona, mas falta WHATSAPP_APP_SECRET para bloquear mensagens falsas."
                      : "Falta WHATSAPP_VERIFY_TOKEN. Sem ele as respostas dos clientes não chegam."
                  }
                />
              )}
              <Conexao
                ligado={conexoes.agente === "claude"}
                titulo="Agente de IA (Claude)"
                sim={`Conectado. Modelo: ${conexoes.modeloIa}`}
                nao="Modo demonstração. Preencha ANTHROPIC_API_KEY para o agente conversar de verdade."
              />
              <Conexao
                ligado={conexoes.google}
                titulo="Busca no Google"
                sim="Conectada. A busca mostra negócios de verdade."
                nao="Sem chave: a busca mostra dados de exemplo. Preencha GOOGLE_PLACES_API_KEY."
              />
              <Conexao
                ligado={conexoes.banco === "supabase"}
                titulo="Banco de dados"
                sim="Supabase. Seus dados ficam salvos na nuvem."
                nao="Arquivos na pasta data. Funciona no seu computador, mas não na Vercel."
              />
              <Conexao
                ligado={conexoes.senha}
                titulo="Senha do painel"
                sim="Definida."
                nao="Sem senha: qualquer pessoa com o link entra. Preencha PAINEL_SENHA."
                alerta
              />
            </ul>
          </Secao>
        )}
      </div>

      {/* Barra de salvar: aparece quando algo mudou */}
      <div
        className={`sticky bottom-20 z-20 mt-6 transition-all md:bottom-4 ${
          mudou || erro || ok ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-[0_8px_30px_rgba(15,92,56,.18)]">
          <span className={`min-w-0 flex-1 text-sm ${erro ? "text-danger" : ok && !mudou ? "text-brand" : "text-ink"}`}>
            {erro ? (
              erro
            ) : ok && !mudou ? (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Check className="h-4 w-4" /> Configurações salvas
              </span>
            ) : (
              "Você tem alterações não salvas."
            )}
          </span>
          {mudou && (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setForm(salvo);
                  setErro("");
                }}
              >
                Descartar
              </Button>
              <Button onClick={salvar} disabled={salvando}>
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Salvar
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const INPUT =
  "h-11 w-full rounded-xl border border-line bg-bg px-3 outline-none transition-colors focus:border-brand focus:bg-surface";

function Secao({
  icone,
  titulo,
  texto,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  texto: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">{icone}</span>
        <div>
          <h2 className="text-lg font-bold">{titulo}</h2>
          <p className="text-sm text-muted">{texto}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{rotulo}</span>
      {children}
      {ajuda && <span className="mt-1 block text-xs text-muted">{ajuda}</span>}
    </label>
  );
}

function Dinheiro({ valor, onChange }: { valor: number; onChange: (v: number) => void }) {
  return (
    <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-bg px-3 focus-within:border-brand focus-within:bg-surface">
      <span className="text-sm font-semibold text-muted">R$</span>
      <input
        type="number"
        min={0}
        step={1}
        value={Number.isFinite(valor) ? valor : ""}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        className="min-w-0 flex-1 bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
    </div>
  );
}

/** Coloca a variável onde está o cursor, sem perder o resto do texto. */
function useInserir(valor: string, onChange: (v: string) => void) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // Onde o cursor estava antes de clicar no botão. Se nunca clicou no texto, entra no final.
  const cursor = useRef<[number, number] | null>(null);
  const lembrar = () => {
    const el = ref.current;
    if (el) cursor.current = [el.selectionStart, el.selectionEnd];
  };
  function inserir(chave: string) {
    const el = ref.current;
    const [ini, fim] = cursor.current ?? [valor.length, valor.length];
    cursor.current = [ini + chave.length, ini + chave.length];
    onChange(valor.slice(0, ini) + chave + valor.slice(fim));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(ini + chave.length, ini + chave.length);
    });
  }
  return { ref, inserir, lembrar };
}

function Chips({ onInserir }: { onInserir: (chave: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {VARIAVEIS.map((v) => (
        <button
          key={v.chave}
          type="button"
          onClick={() => onInserir(v.chave)}
          title={v.ajuda}
          className="rounded-full border border-brand/25 bg-brand-soft px-2.5 py-0.5 font-mono text-xs text-brand-strong transition-colors hover:border-brand"
        >
          {v.chave}
        </button>
      ))}
    </div>
  );
}

function Previa({ texto }: { texto: string }) {
  return (
    <div className="rounded-xl bg-[#efeae2] p-3">
      <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-sm whitespace-pre-wrap text-[#111b21] shadow-sm [overflow-wrap:anywhere]">
        {texto || <span className="text-[#667781]">Mensagem vazia</span>}
      </div>
    </div>
  );
}

function CampoMensagem({
  rotulo,
  ajuda,
  aviso,
  valor,
  padrao,
  onChange,
  config,
}: {
  rotulo: string;
  ajuda: string;
  aviso?: string;
  valor: string;
  padrao: string;
  onChange: (v: string) => void;
  config: Config;
}) {
  const { ref, inserir, lembrar } = useInserir(valor, onChange);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">{rotulo}</span>
        {valor !== padrao && (
          <button
            type="button"
            onClick={() => onChange(padrao)}
            className="inline-flex shrink-0 items-center gap-1 text-xs text-muted hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" /> Voltar ao padrão
          </button>
        )}
      </div>
      <p className="mb-2 text-xs text-muted">{ajuda}</p>
      {aviso && (
        <p className="mb-2 flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" /> {aviso}
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <textarea
            ref={ref}
            onSelect={lembrar}
            value={valor}
            onChange={(e) => onChange(e.target.value)}
            rows={6}
            aria-label={rotulo}
            className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
          />
          <Chips onInserir={inserir} />
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-muted">Prévia ({EXEMPLO.name})</span>
          <Previa texto={preencher(valor, config, EXEMPLO)} />
        </div>
      </div>
    </div>
  );
}

function RespostasRapidas({
  itens,
  onChange,
  config,
}: {
  itens: Config["respostas_rapidas"];
  onChange: (v: Config["respostas_rapidas"]) => void;
  config: Config;
}) {
  const [aberta, setAberta] = useState<number | null>(null);
  const mudar = (i: number, campo: "label" | "texto", v: string) =>
    onChange(itens.map((r, j) => (j === i ? { ...r, [campo]: v } : r)));

  return (
    <div className="space-y-2">
      {itens.map((r, i) => (
        <div key={i} className="rounded-xl border border-line">
          <div className="flex items-center gap-2 p-2 pl-3">
            <input
              value={r.label}
              onChange={(e) => mudar(i, "label", e.target.value)}
              placeholder="Nome do botão"
              maxLength={30}
              aria-label="Nome da resposta"
              className="h-9 min-w-0 flex-1 rounded-lg bg-transparent px-1 font-semibold outline-none focus:bg-bg"
            />
            <Button variant="ghost" className="!h-9 !px-3" onClick={() => setAberta(aberta === i ? null : i)}>
              {aberta === i ? "Fechar" : "Editar texto"}
            </Button>
            <button
              type="button"
              onClick={() => {
                onChange(itens.filter((_, j) => j !== i));
                setAberta(null);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
              aria-label={`Apagar ${r.label || "resposta"}`}
              title="Apagar"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {aberta === i ? (
            <div className="border-t border-line p-3">
              <TextoResposta valor={r.texto} onChange={(v) => mudar(i, "texto", v)} config={config} />
            </div>
          ) : (
            <p className="truncate px-4 pb-3 text-sm text-muted">{r.texto || "Sem texto"}</p>
          )}
        </div>
      ))}
      {itens.length < 8 && (
        <Button
          variant="secondary"
          onClick={() => {
            onChange([...itens, { label: "", texto: "" }]);
            setAberta(itens.length);
          }}
        >
          <Plus className="h-4 w-4" /> Nova resposta
        </Button>
      )}
    </div>
  );
}

function TextoResposta({ valor, onChange, config }: { valor: string; onChange: (v: string) => void; config: Config }) {
  const { ref, inserir, lembrar } = useInserir(valor, onChange);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <textarea
          ref={ref}
          onSelect={lembrar}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          rows={6}
          autoFocus
          placeholder="O que vai ser enviado ao clicar"
          aria-label="Texto da resposta"
          className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
        />
        <Chips onInserir={inserir} />
      </div>
      <Previa texto={preencher(valor, config, EXEMPLO)} />
    </div>
  );
}

function Interruptor({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => onChange(!ligado)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${ligado ? "bg-brand" : "bg-black/15"}`}
    >
      <span
        className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${ligado ? "translate-x-5" : ""}`}
      />
    </button>
  );
}

function Conexao({
  ligado,
  titulo,
  sim,
  nao,
  alerta,
}: {
  ligado: boolean;
  titulo: string;
  sim: string;
  nao: string;
  alerta?: boolean;
}) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      {ligado ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
      ) : alerta ? (
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
      ) : (
        <CircleDashed className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
      )}
      <div className="min-w-0">
        <div className="font-semibold">{titulo}</div>
        <div className="text-sm text-muted">{ligado ? sim : nao}</div>
      </div>
    </li>
  );
}

interface EstadoAvisosApi {
  avisos: Aviso[];
  janelaAte: string | null;
  modo: "meta" | "simulador";
  modeloAviso: boolean;
}

/** 5511987654321 vira (11) 98765-4321 na tela. O que você digitar fica como digitou. */
function mostrarTelefone(v: string) {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(v);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : v;
}

const hora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Aviso no celular / no navegador quando um cliente quer fechar. */
function SecaoAviso({
  form,
  set,
  mudou,
}: {
  form: Config;
  set: <K extends keyof Config>(campo: K, valor: Config[K]) => void;
  mudou: boolean;
}) {
  const [estado, setEstado] = useState<EstadoAvisosApi | null>(null);
  const [permissao, setPermissao] = useState<NotificationPermission | "indisponivel">("default");
  const [testando, setTestando] = useState(false);
  const [resultado, setResultado] = useState<Aviso | null>(null);

  const carregar = () =>
    fetch("/api/avisos")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setEstado(d))
      .catch(() => {});

  useEffect(() => {
    carregar();
    setPermissao(typeof Notification === "undefined" ? "indisponivel" : Notification.permission);
  }, []);

  async function pedirPermissao() {
    if (typeof Notification === "undefined") return;
    setPermissao(await Notification.requestPermission());
  }

  async function testar() {
    setTestando(true);
    setResultado(null);
    try {
      const r = await fetch("/api/avisos", { method: "POST" });
      const d = await r.json();
      if (r.ok) setResultado(d.aviso);
      await carregar();
    } finally {
      setTestando(false);
    }
  }

  const meta = estado?.modo === "meta";

  return (
    <Secao
      icone={<BellRing className="h-5 w-5" />}
      titulo="Aviso quando o cliente quiser fechar"
      texto="Quando a IA passa a conversa para você, o Radar te chama no seu WhatsApp pessoal e no painel."
    >
      <div className="flex items-start gap-4 rounded-xl border border-line p-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{form.aviso_ativo ? "Ligado" : "Desligado"}</p>
          <p className="text-sm text-muted">
            {form.aviso_ativo
              ? "Você recebe o nome do negócio, o que o cliente quer e o link para responder."
              : "Nenhum aviso. Os clientes interessados continuam aparecendo no Quadro e em Conversas."}
          </p>
        </div>
        <Interruptor ligado={form.aviso_ativo} onChange={(v) => set("aviso_ativo", v)} rotulo="Aviso quando o cliente quiser fechar" />
      </div>

      {form.aviso_ativo && (
        <div className="mt-5 grid gap-5">
          <Campo rotulo="Seu WhatsApp pessoal" ajuda="Com DDD. Use o seu número de sempre, não o número do Radar.">
            <input
              type="tel"
              inputMode="tel"
              value={mostrarTelefone(form.aviso_whatsapp)}
              onChange={(e) => set("aviso_whatsapp", e.target.value)}
              placeholder="(11) 98765-4321"
              className={INPUT}
            />
          </Campo>

          {estado && !meta && (
            <p className="flex items-start gap-2 rounded-xl bg-info-soft p-3 text-sm text-info">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Modo simulador.</strong> Por enquanto os avisos aparecem só aqui no painel. Quando você ligar o
                WhatsApp oficial, eles chegam no seu celular.
              </span>
            </p>
          )}

          {meta && form.aviso_whatsapp && !estado?.modeloAviso && (
            <div className="rounded-xl border border-line p-4 text-sm">
              <p className="font-semibold">Regra da Meta: mande um &quot;oi&quot; por dia</p>
              <p className="mt-1 text-muted">
                O WhatsApp oficial só deixa o Radar te mandar mensagem até 24h depois que você mandou uma para ele. Mande um
                &quot;oi&quot; do seu celular para o número do Radar todo dia de manhã. Para não precisar disso, cadastre
                um modelo de aviso na Meta e coloque o nome dele em WHATSAPP_TEMPLATE_AVISO.
              </p>
              <p className={`mt-2 inline-flex items-center gap-1.5 font-semibold ${estado?.janelaAte ? "text-brand" : "text-[#b45309]"}`}>
                {estado?.janelaAte ? <CheckCircle2 className="h-4 w-4" /> : <CircleDashed className="h-4 w-4" />}
                {estado?.janelaAte ? `Pode receber até ${hora(estado.janelaAte)}` : "Agora não chegaria: mande um oi para o número do Radar"}
              </p>
            </div>
          )}

          {meta && estado?.modeloAviso && (
            <p className="flex items-center gap-2 text-sm font-semibold text-brand">
              <CheckCircle2 className="h-4 w-4" /> Modelo de aviso cadastrado: o aviso chega a qualquer hora.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Notificação no navegador</p>
              <p className="text-sm text-muted">
                {permissao === "granted"
                  ? "Ligada. Com o painel aberto (mesmo em outra aba), aparece um alerta no canto da tela."
                  : permissao === "denied"
                    ? "Bloqueada. Para ligar, clique no cadeado ao lado do endereço do site e permita notificações."
                    : permissao === "indisponivel"
                      ? "Este navegador não mostra notificações. O aviso aparece dentro do painel."
                      : "Com o painel aberto (mesmo em outra aba), aparece um alerta no canto da tela."}
              </p>
            </div>
            {permissao === "default" && (
              <Button variant="secondary" onClick={pedirPermissao}>
                <BellRing className="h-4 w-4" /> Permitir
              </Button>
            )}
            {permissao === "granted" && <CheckCircle2 className="h-6 w-6 shrink-0 text-brand" aria-label="Ligada" />}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={testar} disabled={testando || mudou}>
                {testando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Mandar aviso de teste
              </Button>
              {mudou && <span className="text-sm text-muted">Salve as alterações antes de testar.</span>}
            </div>
            {resultado && (
              <p className={`mt-2 flex items-start gap-1.5 text-sm ${resultado.ok ? "text-brand" : "text-danger"}`}>
                {resultado.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                {resultado.detalhe}
              </p>
            )}
          </div>

          {!!estado?.avisos.filter((a) => !a.teste).length && (
            <div>
              <p className="mb-2 text-sm font-semibold">Últimos avisos</p>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {estado.avisos
                  .filter((a) => !a.teste)
                  .slice(0, 3)
                  .map((a) => (
                    <li key={a.id} className="flex items-start gap-3 p-3 text-sm">
                      {a.ok ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {a.negocio} <span className="font-normal text-muted">· {hora(a.criado_em)}</span>
                        </p>
                        <p className="text-muted">{a.detalhe}</p>
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Secao>
  );
}

/** Exemplos para ver a nota mudar enquanto mexe nos pesos. */
const EXEMPLOS_NOTA: (Pick<PlaceResult, "site_status" | "is_mobile" | "phone" | "rating" | "reviews"> & { nome: string; descricao: string })[] = [
  { nome: "Pizzaria Bella Massa", descricao: "Sem site · celular · 248 avaliações", site_status: "sem_site", is_mobile: true, phone: "x", rating: 4.8, reviews: 248 },
  { nome: "Barbearia Central", descricao: "Só Instagram · celular · 56 avaliações", site_status: "so_rede_social", is_mobile: true, phone: "x", rating: 4.4, reviews: 56 },
  { nome: "Salgados da Tia", descricao: "Sem site · fixo · 12 avaliações", site_status: "sem_site", is_mobile: false, phone: "x", rating: 4.1, reviews: 12 },
  { nome: "Hamburgueria Express", descricao: "Tem site · celular · 112 avaliações", site_status: "tem_site", is_mobile: true, phone: "x", rating: 4.5, reviews: 112 },
];

/** Pesos da nota de 0 a 100 da busca. */
function SecaoNota({ form, set }: { form: Config; set: <K extends keyof Config>(campo: K, valor: Config[K]) => void }) {
  const pesos = form.pesos_nota;
  const padrao = igual(pesos, PESOS_PADRAO);
  return (
    <Secao
      icone={<Gauge className="h-5 w-5" />}
      titulo="Nota dos clientes (0 a 100)"
      texto="Na busca, cada lugar ganha uma nota. Diga o que pesa mais para você. Os exemplos mudam na hora."
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          {CRITERIOS.map((c) => (
            <label key={c.chave} className="block">
              <span className="flex items-baseline justify-between gap-3">
                <span>
                  <span className="text-sm font-semibold">{c.rotulo}</span>
                  <span className="block text-xs text-muted">{c.ajuda}</span>
                </span>
                <span className="w-10 text-right text-sm font-bold text-brand tabular-nums">{pesos[c.chave]}</span>
              </span>
              <input
                type="range"
                min={0}
                max={60}
                step={1}
                value={pesos[c.chave]}
                onChange={(e) => set("pesos_nota", { ...pesos, [c.chave]: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[var(--color-brand)]"
              />
            </label>
          ))}
          {!padrao && (
            <button type="button" onClick={() => set("pesos_nota", PESOS_PADRAO)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              <RotateCcw className="h-4 w-4" /> Voltar ao padrão
            </button>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Como fica</p>
          <ul className="space-y-2">
            {EXEMPLOS_NOTA.map((ex) => {
              const n = notaDoLead(ex, pesos);
              const f = faixa(n);
              return (
                <li key={ex.nome} className="flex items-center gap-3 rounded-xl border border-line p-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold tabular-nums ${
                      f === "alto" ? "bg-[#fff1cc] text-[#8a4b00]" : f === "medio" ? "bg-brand-soft text-brand-strong" : "bg-black/5 text-muted"
                    }`}
                  >
                    {n}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{ex.nome}</span>
                    <span className="block truncate text-xs text-muted">{ex.descricao}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">75 ou mais = ótimo cliente. A nota é uma estimativa, não garante a venda.</p>
        </div>
      </div>
    </Secao>
  );
}

interface StatusFollowup {
  modo: "meta" | "simulador";
  modelo: string;
  prontos: number;
  agendados: number;
  enviados: number;
}

/** Follow-up de quem não respondeu + cutucão grátis no meio da conversa. */
function SecaoFollowup({ form, set }: { form: Config; set: <K extends keyof Config>(campo: K, valor: Config[K]) => void }) {
  const [status, setStatus] = useState<StatusFollowup | null>(null);
  const fu = useInserir(form.followup_texto, (v) => set("followup_texto", v));
  const cu = useInserir(form.cutucao_texto, (v) => set("cutucao_texto", v));

  useEffect(() => {
    fetch("/api/followup")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setStatus(d))
      .catch(() => {});
  }, []);

  const faltaModelo = status?.modo === "meta" && !status.modelo;

  return (
    <Secao
      icone={<Repeat className="h-5 w-5" />}
      titulo="Follow-up automático"
      texto="Manda de novo para quem não respondeu, no horário das abordagens automáticas e uma mensagem por vez."
    >
      <div className="flex items-start gap-4 rounded-xl border border-line p-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Quem foi abordado e não respondeu</p>
          <p className="text-sm text-muted">
            {form.followup_ativo
              ? `Depois de ${form.followup_dias} dias sem resposta, manda mais uma mensagem (até ${form.followup_max} ${form.followup_max > 1 ? "vezes" : "vez"}).`
              : "Desligado. Quem não responder fica parado em Abordado."}
          </p>
        </div>
        <Interruptor ligado={form.followup_ativo} onChange={(v) => set("followup_ativo", v)} rotulo="Follow-up de quem não respondeu" />
      </div>

      {form.followup_ativo && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-sm font-semibold">Esperar quantos dias</span>
              <div className="flex flex-wrap gap-1.5">
                {[2, 3, 5, 7].map((d) => (
                  <Pilula key={d} ativo={form.followup_dias === d} onClick={() => set("followup_dias", d)}>
                    {d} dias
                  </Pilula>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-semibold">Quantas vezes no máximo</span>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2].map((n) => (
                  <Pilula key={n} ativo={form.followup_max === n} onClick={() => set("followup_max", n)}>
                    {n} {n > 1 ? "vezes" : "vez"}
                  </Pilula>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="mb-1 block text-sm font-semibold">Texto do follow-up</span>
            <p className="mb-2 text-xs text-muted">
              Cópia do modelo cadastrado na Meta (WHATSAPP_TEMPLATE_FOLLOWUP). Mudar aqui não muda o modelo lá.
            </p>
            <textarea
              ref={fu.ref}
              value={form.followup_texto}
              onChange={(e) => set("followup_texto", e.target.value)}
              onSelect={fu.lembrar}
              onBlur={fu.lembrar}
              rows={3}
              className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
            <Chips onInserir={fu.inserir} />
          </div>

          <p
            className={`flex items-start gap-2 rounded-xl p-3 text-sm ${faltaModelo ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {faltaModelo ? (
                <>
                  <strong>Falta o modelo.</strong> Com o WhatsApp oficial, o follow-up só sai com um modelo aprovado na Meta.
                  Cadastre e coloque o nome em WHATSAPP_TEMPLATE_FOLLOWUP (veja o .env.example).
                </>
              ) : (
                <>
                  <strong>Custa como uma abordagem.</strong> O cliente nunca respondeu, então a Meta cobra o follow-up e ele
                  conta no seu limite do dia. 1 vez já costuma bastar.
                </>
              )}
            </span>
          </p>

          {status && (
            <p className="text-sm text-muted">
              Agora: <strong className="text-ink">{status.prontos}</strong> prontos para sair,{" "}
              <strong className="text-ink">{status.agendados}</strong> esperando o prazo,{" "}
              <strong className="text-ink">{status.enviados}</strong> já enviados.
              {!form.agendamento_ativo && " Usa os dias e horários das Abordagens automáticas."}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 flex items-start gap-4 rounded-xl border border-line p-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Cutucão no meio da conversa (grátis)</p>
          <p className="text-sm text-muted">
            O cliente respondeu, a IA falou e ele sumiu? Perto de fechar as 24h (quando ainda é de graça), manda um lembrete
            curto. Uma vez por conversa, só quando a IA está cuidando dela.
          </p>
        </div>
        <Interruptor ligado={form.cutucao_ativo} onChange={(v) => set("cutucao_ativo", v)} rotulo="Cutucão no meio da conversa" />
      </div>
      {form.cutucao_ativo && (
        <div className="mt-3">
          <textarea
            ref={cu.ref}
            value={form.cutucao_texto}
            onChange={(e) => set("cutucao_texto", e.target.value)}
            onSelect={cu.lembrar}
            onBlur={cu.lembrar}
            rows={2}
            aria-label="Texto do cutucão"
            className="w-full rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-brand focus:bg-surface"
          />
          <Chips onInserir={cu.inserir} />
        </div>
      )}
    </Secao>
  );
}

function Pilula({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
        ativo ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface hover:border-brand"
      }`}
    >
      {children}
    </button>
  );
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Trava de gasto: quantas chamadas ao Google Places o painel pode fazer por mês. */
function SecaoLimiteGoogle({
  form,
  set,
  uso,
  ligado,
}: {
  form: Config;
  set: <K extends keyof Config>(campo: K, valor: Config[K]) => void;
  uso: { mes: string; chamadas: number } | null;
  ligado: boolean;
}) {
  const limite = form.google_limite_mes;
  const usadas = uso?.chamadas ?? 0;
  const pct = limite > 0 ? Math.min(100, Math.round((usadas / limite) * 100)) : 0;
  const mes = uso ? MESES[Number(uso.mes.slice(5, 7)) - 1] : "";
  const cor = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-[#e0a100]" : "bg-brand";

  return (
    <Secao
      icone={<Search className="h-5 w-5" />}
      titulo="Limite da busca no Google"
      texto="Quando chegar no limite do mês, a busca para sozinha em vez de gerar cobrança. Volta no dia 1º."
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="number"
          min={10}
          max={20000}
          value={limite}
          onChange={(e) => set("google_limite_mes", Number(e.target.value))}
          className="h-11 w-28 rounded-xl border border-line bg-bg px-3 text-center text-lg font-bold outline-none focus:border-brand [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          aria-label="Buscas no Google por mês"
        />
        <span className="text-sm text-muted">por mês</span>
        <div className="flex gap-1.5">
          {[300, 900, 3000].map((n) => (
            <Pilula key={n} ativo={limite === n} onClick={() => set("google_limite_mes", n)}>
              {n.toLocaleString("pt-BR")}
            </Pilula>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-line p-4">
        <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold">Usadas em {mes || "este mês"}</span>
          <span className="tabular-nums text-muted">
            <span className="font-bold text-ink">{usadas.toLocaleString("pt-BR")}</span> de {limite.toLocaleString("pt-BR")}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-bg" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Buscas usadas no mês">
          <div className={`h-full rounded-full ${cor}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">
          Cada tipo de negócio que você busca usa de 1 a 3 (o Google manda 20 lugares por vez). Busca por distância usa mais 1.
          O Google dá cerca de 1.000 por mês de graça, então 900 fica abaixo disso.
          {!ligado && " Sem a chave do Google, a busca usa dados de exemplo e não conta aqui."}
        </p>
      </div>
    </Secao>
  );
}

/** Em quantos meses pagar inteiro (+ manutenção) passa a sair mais barato que a assinatura. */
function mesesParaCompensar(p: Plano) {
  const economiaPorMes = p.mensal - p.manutencao;
  const aMais = p.inteiro - p.entrada;
  if (economiaPorMes <= 0) return null;
  return Math.ceil(aMais / economiaPorMes);
}

/** Seus produtos com os dois jeitos de pagar: assinatura ou inteiro. */
function SecaoPlanos({ form, set }: { form: Config; set: <K extends keyof Config>(campo: K, valor: Config[K]) => void }) {
  const mudar = (i: number, campo: keyof Plano, valor: string | number) =>
    set(
      "planos",
      form.planos.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)),
    );
  const remover = (i: number) => set("planos", form.planos.filter((_, j) => j !== i));
  const adicionar = () =>
    set("planos", [
      ...form.planos,
      { id: `plano-${Date.now().toString(36)}`, nome: "", descricao: "", entrada: 0, mensal: 0, inteiro: 0, manutencao: 0 },
    ]);

  return (
    <Secao
      icone={<Wallet className="h-5 w-5" />}
      titulo="Planos e preços"
      texto="O que você vende e quanto custa. O agente de IA oferece a assinatura primeiro e o pagamento inteiro como alternativa."
    >
      <div className="space-y-3">
        {form.planos.map((p, i) => {
          const meses = mesesParaCompensar(p);
          const anoAssinatura = p.entrada + p.mensal * 12;
          const anoInteiro = p.inteiro + p.manutencao * 12;
          return (
            <div key={p.id} className="rounded-xl border border-line p-4">
              <div className="flex items-start gap-2">
                <div className="grid min-w-0 flex-1 gap-2">
                  <input
                    value={p.nome}
                    onChange={(e) => mudar(i, "nome", e.target.value)}
                    placeholder="Nome do plano, ex: Landing page"
                    className={`${INPUT} font-semibold`}
                    aria-label="Nome do plano"
                  />
                  <input
                    value={p.descricao}
                    onChange={(e) => mudar(i, "descricao", e.target.value)}
                    placeholder="O que entra, em uma frase (a IA usa para explicar)"
                    className={`${INPUT} text-sm`}
                    aria-label="Descrição do plano"
                  />
                </div>
                {form.planos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remover(i)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-danger-soft hover:text-danger"
                    aria-label={`Remover ${p.nome || "plano"}`}
                    title="Remover plano"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-brand-soft/60 p-3">
                  <p className="mb-2 text-sm font-semibold text-brand-strong">Assinatura</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Campo rotulo="Entrada">
                      <Dinheiro valor={p.entrada} onChange={(v) => mudar(i, "entrada", v)} />
                    </Campo>
                    <Campo rotulo="Por mês">
                      <Dinheiro valor={p.mensal} onChange={(v) => mudar(i, "mensal", v)} />
                    </Campo>
                  </div>
                </div>
                <div className="rounded-xl bg-bg p-3">
                  <p className="mb-2 text-sm font-semibold">Pagar inteiro</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Campo rotulo="Valor">
                      <Dinheiro valor={p.inteiro} onChange={(v) => mudar(i, "inteiro", v)} />
                    </Campo>
                    <Campo rotulo="Manutenção/mês">
                      <Dinheiro valor={p.manutencao} onChange={(v) => mudar(i, "manutencao", v)} />
                    </Campo>
                  </div>
                </div>
              </div>

              {p.mensal > 0 && p.inteiro > 0 && (
                <p className="mt-2 text-xs text-muted">
                  1º ano: assinatura {reais(anoAssinatura)} · inteiro + manutenção {reais(anoInteiro)}.{" "}
                  {meses == null ? (
                    <span className="font-semibold text-warn">A manutenção está mais cara que a assinatura: todo mundo vai preferir assinar.</span>
                  ) : meses <= 12 ? (
                    <span className="font-semibold text-warn">
                      Pagar inteiro já compensa em {meses} {meses > 1 ? "meses" : "mês"}: a maioria vai preferir pagar inteiro.
                    </span>
                  ) : (
                    `Pagar inteiro só compensa depois de ${meses >= 24 ? `${(meses / 12).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} anos` : `${meses} meses`}.`
                  )}
                </p>
              )}
            </div>
          );
        })}

        {form.planos.length < 6 && (
          <Button type="button" variant="secondary" onClick={adicionar}>
            <Plus className="h-4 w-4" /> Adicionar plano
          </Button>
        )}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Fidelidade da assinatura" ajuda="Meses mínimos. 0 = sem fidelidade.">
          <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-bg px-3 focus-within:border-brand focus-within:bg-surface">
            <input
              type="number"
              min={0}
              max={36}
              value={Number.isFinite(form.fidelidade_meses) ? form.fidelidade_meses : ""}
              onChange={(e) => set("fidelidade_meses", e.target.value === "" ? NaN : Number(e.target.value))}
              className="min-w-0 flex-1 bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-muted">meses</span>
          </div>
        </Campo>
        <Campo rotulo="Alteração simples avulsa" ajuda="Só para quem pagou inteiro e não tem manutenção.">
          <Dinheiro valor={form.alteracao_avulsa} onChange={(v) => set("alteracao_avulsa", v)} />
        </Campo>
        <Campo rotulo="Seção ou página nova" ajuda="Cobrado de todos, cada uma.">
          <Dinheiro valor={form.preco_secao_nova} onChange={(v) => set("preco_secao_nova", v)} />
        </Campo>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Redesenhar o layout" ajuda="Porcentagem do valor de pagar inteiro do plano.">
          <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-bg px-3 focus-within:border-brand focus-within:bg-surface">
            <input
              type="number"
              min={0}
              max={200}
              value={Number.isFinite(form.redesenho_percentual) ? form.redesenho_percentual : ""}
              onChange={(e) => set("redesenho_percentual", e.target.value === "" ? NaN : Number(e.target.value))}
              className="min-w-0 flex-1 bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-muted">%</span>
          </div>
        </Campo>
        <div className="rounded-xl bg-bg p-3 text-sm sm:col-span-2">
          <p className="font-semibold">Quanto fica o redesenho</p>
          <p className="mt-1 text-muted">
            {form.planos
              .filter((p) => p.nome && p.inteiro > 0)
              .map((p) => `${p.nome}: ${reais(precoRedesenho(p, form))}`)
              .join(" · ") || "Cadastre os planos acima."}
          </p>
        </div>
      </div>

      <p className="mt-4 rounded-xl border border-brand/30 bg-brand-soft p-3 text-sm text-brand-strong">
        <strong>Incluso sem limite</strong> na assinatura e na manutenção: alterações simples, como trocar textos, fotos,
        preços, itens do cardápio, horários e contatos. Seção nova e redesenho são cobrados à parte.
      </p>
    </Secao>
  );
}
