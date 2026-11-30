/**
 * Blocos de "esqueleto" que imitam o formato de cada tela enquanto os dados carregam.
 * Ficam no lugar exato do conteúdo, então a página não pula quando os dados chegam.
 */

export function Osso({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden />;
}

/** Envolve um esqueleto e avisa leitores de tela que a página está carregando. */
export function Carregando({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className} role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  );
}

function Cartao({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-2xl border border-line bg-surface p-4 sm:p-5 ${className}`}>{children}</div>;
}

/** Título de página (traço verde, título e subtítulo). */
export function CabecalhoSkeleton({ comBotao }: { comBotao?: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2.5">
        <span className="block h-1 w-10 rounded-full bg-brand/40" />
        <Osso className="h-8 w-48" />
        <Osso className="h-4 w-72 max-w-[80vw]" />
      </div>
      {comBotao && <Osso className="h-12 w-44 rounded-xl" />}
    </div>
  );
}

export function InicioSkeleton() {
  return (
    <Carregando className="mx-auto max-w-6xl">
      <CabecalhoSkeleton comBotao />
      <div className="space-y-5">
        <Osso className="h-[62px] rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="col-span-2 rounded-2xl bg-brand/15 p-5 lg:col-span-1">
            <Osso className="h-4 w-32 bg-brand/20" />
            <Osso className="mt-4 h-10 w-40 bg-brand/20" />
            <Osso className="mt-3 h-3 w-28 bg-brand/20" />
          </div>
          {[0, 1, 2].map((i) => (
            <Cartao key={i} className={i === 2 ? "col-span-2 lg:col-span-1" : ""}>
              <Osso className="h-4 w-28" />
              <Osso className="mt-4 h-9 w-16" />
              <Osso className="mt-3 h-3 w-24" />
            </Cartao>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <Cartao className="lg:col-span-2">
            <Osso className="h-5 w-36" />
            <Osso className="mt-2 h-3 w-64 max-w-full" />
            {/* Barras do gráfico */}
            <div className="mt-6 flex h-52 items-end gap-2 lg:h-72">
              {[35, 55, 20, 70, 45, 85, 30, 60, 40, 75, 25, 50, 65, 45].map((h, i) => (
                <div key={i} className="flex h-full flex-1 items-end justify-center gap-[2px]">
                  <Osso className="w-full max-w-2.5 rounded-b-none" style={{ height: `${h}%` }} />
                  <Osso className="w-full max-w-2.5 rounded-b-none" style={{ height: `${h * 0.55}%` }} />
                </div>
              ))}
            </div>
          </Cartao>
          <Cartao>
            <Osso className="h-5 w-32" />
            <Osso className="mt-2 h-3 w-48" />
            <div className="mt-5 space-y-4">
              {[0, 1, 2, 3, 4].map((i) => (
                <LinhaPessoa key={i} />
              ))}
            </div>
          </Cartao>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Cartao>
            <Osso className="h-5 w-36" />
            <div className="mt-5 space-y-4">
              {[100, 76, 45, 21, 10].map((w, i) => (
                <div key={i}>
                  <div className="mb-1.5 flex justify-between">
                    <Osso className="h-3.5 w-24" />
                    <Osso className="h-3.5 w-8" />
                  </div>
                  <div className="h-3 rounded-full bg-brand-soft">
                    <Osso className="h-full rounded-full" style={{ width: `${Math.max(w, 6)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Cartao>
          <Cartao>
            <Osso className="h-5 w-24" />
            <div className="mt-5 space-y-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 border-t border-line pt-3.5">
                  <Osso className="h-4 flex-1" />
                  <Osso className="h-4 w-8" />
                  <Osso className="h-4 w-8" />
                  <Osso className="h-4 w-12" />
                  <Osso className="h-4 w-6" />
                </div>
              ))}
            </div>
          </Cartao>
        </div>
      </div>
    </Carregando>
  );
}

function LinhaPessoa() {
  return (
    <div className="flex items-center gap-3">
      <Osso className="h-10 w-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Osso className="h-4 w-3/5" />
        <Osso className="h-3 w-4/5" />
      </div>
    </div>
  );
}

/** Colunas do quadro com cards. */
export function QuadroSkeleton() {
  const cardsPorColuna = [3, 2, 3, 1, 1, 0];
  return (
    <Carregando>
      <div className="mb-4 flex flex-wrap gap-2">
        <Osso className="h-9 w-52 rounded-full" />
        <Osso className="h-9 w-60 rounded-full" />
      </div>
      <div className="-mx-4 flex gap-4 overflow-hidden px-4 pb-4 sm:-mx-8 sm:px-8">
        {cardsPorColuna.map((n, c) => (
          <div key={c} className="flex w-72 shrink-0 flex-col rounded-2xl bg-[#e6f1ea] p-3">
            <div className="mb-3 space-y-2 px-1">
              <div className="flex items-center gap-2">
                <Osso className="h-2.5 w-2.5 rounded-full" />
                <Osso className="h-4 w-24" />
                <Osso className="ml-auto h-4 w-6 rounded-full" />
              </div>
              <Osso className="h-3 w-40" />
              {c === 0 && <Osso className="mt-3 h-10 w-full rounded-xl bg-brand/20" />}
            </div>
            <div className="flex min-h-24 flex-col gap-2">
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="rounded-xl border border-line bg-surface p-3">
                  <Osso className="h-4 w-4/5" />
                  <Osso className="mt-2 h-3 w-3/5" />
                  <div className="mt-3 flex gap-1">
                    <Osso className="h-5 w-16 rounded-full" />
                    <Osso className="h-5 w-16 rounded-full" />
                  </div>
                </div>
              ))}
              {n === 0 && <div className="h-16 rounded-xl border-2 border-dashed border-black/10" />}
            </div>
          </div>
        ))}
      </div>
    </Carregando>
  );
}

/** Lista de conversas (lado esquerdo) e área do chat. */
export function ConversasSkeleton() {
  return (
    <Carregando className="flex min-h-0 flex-1 overflow-hidden bg-white">
      <div className="flex w-full shrink-0 flex-col border-[#e9edef] md:w-[340px] md:border-r lg:w-[380px]">
        <div className="space-y-3 px-4 pt-4 pb-3">
          <Osso className="h-7 w-36" />
          <Osso className="h-10 w-full rounded-xl" />
          <div className="flex gap-2">
            <Osso className="h-8 w-16 rounded-full" />
            <Osso className="h-8 w-24 rounded-full" />
          </div>
        </div>
        <div className="flex-1 space-y-5 border-t border-[#e9edef] px-3 pt-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Osso className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex justify-between gap-3">
                  <Osso className="h-4 w-2/5" />
                  <Osso className="h-3 w-10" />
                </div>
                <Osso className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden flex-1 flex-col md:flex">
        <ChatSkeleton />
      </div>
    </Carregando>
  );
}

/** Cabeçalho do chat e algumas bolhas de mensagem. */
export function ChatSkeleton() {
  const bolhas: { minha: boolean; w: string; h: string }[] = [
    { minha: true, w: "w-[58%]", h: "h-20" },
    { minha: false, w: "w-[30%]", h: "h-10" },
    { minha: true, w: "w-[46%]", h: "h-16" },
    { minha: false, w: "w-[38%]", h: "h-10" },
    { minha: true, w: "w-[52%]", h: "h-24" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-hidden>
      <div className="flex h-[68px] shrink-0 items-center gap-3 border-b border-[#e9edef] bg-white px-5">
        <Osso className="h-11 w-11 rounded-full" />
        <div className="flex-1 space-y-2">
          <Osso className="h-4 w-48" />
          <Osso className="h-3 w-32" />
        </div>
        <Osso className="h-8 w-32 rounded-full" />
      </div>
      <div className="flex-1 space-y-3 overflow-hidden bg-[#f5f1eb] px-[5%] py-5">
        {bolhas.map((b, i) => (
          <div key={i} className={`flex ${b.minha ? "justify-end" : "justify-start"}`}>
            <Osso className={`${b.w} ${b.h} rounded-xl ${b.minha ? "bg-[#cfeccb]" : "bg-white"}`} />
          </div>
        ))}
      </div>
      <div className="shrink-0 bg-[#f0f2f5] px-5 py-3">
        <Osso className="h-12 w-full rounded-2xl bg-white" />
      </div>
    </div>
  );
}

/** Seções de formulário da tela Configurações. */
export function ConfiguracoesSkeleton() {
  return (
    <Carregando className="space-y-5">
      {[4, 2, 3].map((campos, s) => (
        <Cartao key={s} className="sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <Osso className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Osso className="h-5 w-40" />
              <Osso className="h-3 w-4/5" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: campos }, (_, i) => (
              <div key={i} className="space-y-2">
                <Osso className="h-3.5 w-28" />
                <Osso className="h-11 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </Cartao>
      ))}
    </Carregando>
  );
}

/** Cards de resultado da busca. */
export function BuscaSkeleton() {
  return (
    <Carregando className="mt-6">
      <Osso className="h-6 w-64" />
      <div className="mt-3 flex flex-wrap gap-2">
        {[28, 24, 28, 22].map((w, i) => (
          <Osso key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      <div className="mt-4 lg:grid lg:grid-cols-[260px_1fr] lg:gap-6">
        <div className="hidden space-y-5 rounded-2xl border border-line bg-surface p-4 lg:block">
          {[3, 3, 2].map((n, g) => (
            <div key={g} className="space-y-2.5">
              <Osso className="h-3 w-20" />
              {Array.from({ length: n }, (_, i) => (
                <Osso key={i} className="h-4 w-full" />
              ))}
            </div>
          ))}
        </div>
        <div>
          <div className="mb-3 flex gap-2">
            <Osso className="h-10 flex-1 rounded-xl" />
            <Osso className="h-10 w-48 rounded-xl" />
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
                <Osso className="h-5 w-5 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <Osso className="h-4 w-3/5" />
                  <Osso className="h-3 w-4/5" />
                  <div className="flex gap-1.5 pt-1">
                    <Osso className="h-5 w-20 rounded-full" />
                    <Osso className="h-5 w-16 rounded-full" />
                    <Osso className="h-5 w-24 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Carregando>
  );
}
