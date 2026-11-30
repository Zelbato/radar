import { parseBrazilPhone } from "./phone";
import { classifySite } from "./site";
import type { PlaceResult } from "./types";
import { demoResults } from "./demo";
import { gastarBuscaGoogle, LimiteGoogleError } from "./cotaGoogle";

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";
const FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.googleMapsUri",
  "places.businessStatus",
  "places.location",
  "nextPageToken",
].join(",");

/** Até 3 páginas de 20 = 60 resultados por busca (limite do Google). */
const MAX_PAGES = 3;

interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  businessStatus?: string;
  location?: { latitude: number; longitude: number };
}

interface Ponto {
  latitude: number;
  longitude: number;
}

/** Distância em linha reta entre dois pontos, em km. */
function distanciaKm(a: Ponto, b: Ponto) {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

async function chamarGoogle(key: string, fields: string, body: Record<string, unknown>) {
  await gastarBuscaGoogle(); // conta no limite do mês; se já chegou nele, para aqui
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": fields },
    body: JSON.stringify({ languageCode: "pt-BR", regionCode: "BR", ...body }),
    cache: "no-store",
  });
  if (!res.ok) {
    const texto = await res.text();
    throw new Error(`Google Places respondeu ${res.status}: ${texto.slice(0, 300)}`);
  }
  return res.json();
}

/** Acha o ponto central de "Centro, Santo André, SP" usando a própria busca do Google Places. */
export async function centroDe(onde: string): Promise<Ponto | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { latitude: -23.6639, longitude: -46.5383 }; // modo de exemplo
  const data = (await chamarGoogle(key, "places.location", { textQuery: onde, pageSize: 1 })) as { places?: GooglePlace[] };
  return data.places?.[0]?.location ?? null;
}

export function isDemoMode() {
  return !process.env.GOOGLE_PLACES_API_KEY;
}

/**
 * Busca no Google Maps. Sem raio: "pizzaria em Santo André". Com raio: pizzarias perto do centro
 * de `onde`, e só fica quem está dentro dos km escolhidos.
 */
export async function searchPlaces(niche: string, onde: string, raio?: { centro: Ponto; km: number }): Promise<PlaceResult[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return demoResults(niche, onde, raio?.km);

  const results: PlaceResult[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    let data: { places?: GooglePlace[]; nextPageToken?: string };
    try {
      data = await chamarGoogle(key, FIELDS, {
        textQuery: raio ? niche : `${niche} em ${onde}`,
        pageSize: 20,
        ...(raio
          ? { locationBias: { circle: { center: raio.centro, radius: Math.min(raio.km * 1000, 50000) } } }
          : {}),
        ...(pageToken ? { pageToken } : {}),
      });
    } catch (e) {
      // Limite do mês acabou no meio: fica com as páginas que já vieram.
      if (e instanceof LimiteGoogleError && page > 0) break;
      throw e;
    }

    for (const p of data.places ?? []) {
      if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
      const r = toResult(p);
      if (raio && p.location) {
        r.distancia_km = Math.round(distanciaKm(raio.centro, p.location) * 10) / 10;
        if (r.distancia_km > raio.km) continue; // o Google dá preferência ao raio, mas pode trazer de fora
      }
      results.push(r);
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return results;
}

function toResult(p: GooglePlace): PlaceResult {
  const phone = parseBrazilPhone(p.nationalPhoneNumber);
  return {
    place_id: p.id,
    name: p.displayName?.text ?? "Sem nome",
    address: p.formattedAddress ?? null,
    ...phone,
    website: p.websiteUri ?? null,
    site_status: classifySite(p.websiteUri),
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? null,
    maps_url: p.googleMapsUri ?? null,
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
  };
}
