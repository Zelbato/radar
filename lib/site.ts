import type { SiteStatus } from "./types";

// Links que não contam como "site próprio": redes sociais, delivery e agregadores.
const NOT_OWN_SITE = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "tiktok.com",
  "linktr.ee",
  "linktree",
  "wa.me",
  "whatsapp.com",
  "api.whatsapp.com",
  "ifood.com.br",
  "aiqfome.com",
  "rappi.com",
  "anota.ai",
  "goomer.app",
  "cardapioweb.com",
  "menudino.com",
  "business.site",
  "g.page",
  "goo.gl",
  "maps.app.goo.gl",
  "bit.ly",
  "beacons.ai",
  "booksy.com",
  "trinks.com",
];

export function classifySite(url: string | null | undefined): SiteStatus {
  if (!url) return "sem_site";
  let host = url.toLowerCase();
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    // URL estranha: compara a string inteira
  }
  return NOT_OWN_SITE.some((d) => host === d || host.endsWith(`.${d}`) || host.includes(d))
    ? "so_rede_social"
    : "tem_site";
}
