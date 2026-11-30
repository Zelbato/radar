import { SITE_INFO, type PlaceResult } from "./types";

/**
 * Baixa uma planilha .csv que abre direto no Excel e no Google Planilhas.
 * Usa ponto e vírgula (padrão do Excel em português) e BOM para os acentos saírem certos.
 */
export function baixarPlanilha(
  linhas: (PlaceResult & { niche: string; saved?: boolean })[],
  nota: (r: PlaceResult) => number,
  nomeArquivo: string,
) {
  const cab = [
    "Nome",
    "Tipo de negócio",
    "Nota do Radar",
    "Site",
    "Link",
    "Telefone",
    "Tipo de telefone",
    "WhatsApp",
    "Nota no Google",
    "Avaliações",
    "Distância (km)",
    "Endereço",
    "Google Maps",
    "Já no quadro",
  ];
  const celula = (v: unknown) => {
    const t = v == null ? "" : String(v);
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const numero = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
  const corpo = linhas.map((r) =>
    [
      r.name,
      r.niche,
      nota(r),
      SITE_INFO[r.site_status].label,
      r.website ?? "",
      r.phone ?? "",
      r.phone ? (r.is_mobile ? "Celular" : "Fixo") : "",
      r.is_mobile && r.whatsapp ? `https://wa.me/${r.whatsapp}` : "",
      numero(r.rating),
      r.reviews ?? "",
      numero(r.distancia_km),
      r.address ?? "",
      r.maps_url ?? "",
      r.saved ? "Sim" : "Não",
    ]
      .map(celula)
      .join(";"),
  );
  const csv = "﻿" + [cab.join(";"), ...corpo].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
