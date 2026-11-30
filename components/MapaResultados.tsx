"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { faixa } from "@/lib/potencial";
import type { PlaceResult } from "@/lib/types";

/**
 * Mapa dos resultados com OpenStreetMap (grátis, sem chave). A biblioteca Leaflet é carregada
 * da internet só quando você abre o mapa, então não precisa instalar nada.
 */

const LEAFLET = "https://unpkg.com/leaflet@1.9.4/dist";

// Tipos mínimos do Leaflet que usamos (ele chega pela internet, sem pacote instalado).
interface LMarker {
  addTo(m: unknown): LMarker;
  on(ev: string, fn: () => void): LMarker;
  bindTooltip(t: string, o?: Record<string, unknown>): LMarker;
}
interface LMap {
  remove(): void;
  fitBounds(b: [number, number][], o?: Record<string, unknown>): void;
  setView(c: [number, number], z: number): void;
}
interface LLayer {
  addTo(m: LMap): LLayer;
  clearLayers(): void;
}
interface Leaflet {
  map(el: HTMLElement, o?: Record<string, unknown>): LMap;
  tileLayer(url: string, o: Record<string, unknown>): { addTo(m: LMap): void };
  circleMarker(c: [number, number], o: Record<string, unknown>): LMarker;
  layerGroup(): LLayer;
}

let carregando: Promise<Leaflet> | null = null;
function carregarLeaflet(): Promise<Leaflet> {
  const w = window as unknown as { L?: Leaflet };
  if (w.L) return Promise.resolve(w.L);
  carregando ??= new Promise((ok, erro) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = `${LEAFLET}/leaflet.css`;
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = `${LEAFLET}/leaflet.js`;
    js.onload = () => (w.L ? ok(w.L) : erro(new Error("Leaflet não carregou")));
    js.onerror = () => {
      carregando = null;
      erro(new Error("Sem internet para carregar o mapa"));
    };
    document.head.appendChild(js);
  });
  return carregando;
}

const COR = { alto: "#d97706", medio: "#1b7f4f", baixo: "#9aa3a0" } as const;

export function MapaResultados({
  lugares,
  nota,
  selecionados,
  onAbrir,
}: {
  lugares: (PlaceResult & { saved?: boolean })[];
  nota: (r: PlaceResult) => number;
  selecionados: Set<string>;
  onAbrir: (id: string) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<LMap | null>(null);
  const camada = useRef<LLayer | null>(null);
  const L = useRef<Leaflet | null>(null);
  const [erro, setErro] = useState("");
  const [pronto, setPronto] = useState(false);
  const comPosicao = lugares.filter((r) => r.lat != null && r.lng != null);

  useEffect(() => {
    let vivo = true;
    carregarLeaflet()
      .then((lib) => {
        if (!vivo || !caixa.current) return;
        L.current = lib;
        mapa.current = lib.map(caixa.current, { scrollWheelZoom: false });
        lib
          .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "© OpenStreetMap",
          })
          .addTo(mapa.current);
        camada.current = lib.layerGroup().addTo(mapa.current);
        setPronto(true);
      })
      .catch((e: Error) => vivo && setErro(e.message));
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Redesenha os pontos quando a lista, a seleção ou os filtros mudam.
  useEffect(() => {
    const lib = L.current;
    if (!pronto || !lib || !mapa.current || !camada.current) return;
    camada.current.clearLayers();
    for (const r of comPosicao) {
      const n = nota(r);
      const marcado = selecionados.has(r.place_id);
      lib
        .circleMarker([r.lat!, r.lng!], {
          radius: marcado ? 11 : 8,
          color: marcado ? "#0f5c38" : "#ffffff",
          weight: marcado ? 3 : 2,
          fillColor: r.saved ? "#4a6fa5" : COR[faixa(n)],
          fillOpacity: 0.95,
        })
        .bindTooltip(`<strong>${escapar(r.name)}</strong><br>Nota ${n}${r.saved ? " · já no quadro" : ""}`, { direction: "top" })
        .on("click", () => onAbrir(r.place_id))
        .addTo(camada.current);
    }
    if (comPosicao.length) {
      mapa.current.fitBounds(
        comPosicao.map((r) => [r.lat!, r.lng!] as [number, number]),
        { padding: [30, 30], maxZoom: 15 },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, lugares, selecionados]);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative h-[60vh] min-h-80">
        <div ref={caixa} className="absolute inset-0 z-0" />
        {!pronto && !erro && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando mapa...
          </div>
        )}
        {erro && <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-danger">{erro}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-muted">
        <Legenda cor={COR.alto} texto="Ótimo (75+)" />
        <Legenda cor={COR.medio} texto="Bom (50-74)" />
        <Legenda cor={COR.baixo} texto="Fraco" />
        <Legenda cor="#4a6fa5" texto="Já no quadro" />
        <span className="ml-auto">
          {comPosicao.length < lugares.length
            ? `${lugares.length - comPosicao.length} sem localização`
            : "Toque num ponto para abrir a ficha"}
        </span>
      </div>
    </div>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full border-2 border-white shadow" style={{ background: cor }} />
      {texto}
    </span>
  );
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
