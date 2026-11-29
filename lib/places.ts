import { parseBrazilPhone } from "./phone";
import { classifySite } from "./site";
import type { PlaceResult } from "./types";
import { demoResults } from "./demo";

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
}

export function isDemoMode() {
  return !process.env.GOOGLE_PLACES_API_KEY;
}

export async function searchPlaces(niche: string, city: string): Promise<PlaceResult[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return demoResults(niche, city);

  const results: PlaceResult[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": FIELDS,
      },
      body: JSON.stringify({
        textQuery: `${niche} em ${city}`,
        languageCode: "pt-BR",
        regionCode: "BR",
        pageSize: 20,
        ...(pageToken ? { pageToken } : {}),
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Google Places respondeu ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as { places?: GooglePlace[]; nextPageToken?: string };
    for (const p of data.places ?? []) {
      if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
      results.push(toResult(p));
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
  };
}
