import { parseBrazilPhone } from "./phone";
import { classifySite } from "./site";
import type { PlaceResult } from "./types";

// Dados de exemplo usados quando não há chave do Google configurada.
const NAMES: Record<string, string[]> = {
  pizzaria: ["Pizzaria Forno a Lenha", "Bella Massa", "Pizza do Bairro", "Don Giuseppe", "Pizzaria Sabor & Cia", "Napoli Express", "Pizza na Pedra", "Cantinho da Pizza"],
  lanchonete: ["Lanchonete do Zé", "X-Burguer da Praça", "Lanches Big Bom", "Point do Lanche", "Sabor da Esquina", "Lanchonete Central", "Bar e Lanches Avenida", "Burguer da Vila"],
  salgados: ["Salgados da Tia Cida", "Coxinha de Ouro", "Empório dos Salgados", "Salgaderia Delícia", "Casa do Pastel", "Salgados & Festa", "Mini Salgados Bom Gosto", "Esfiharia Sultão"],
  restaurante: ["Restaurante Tempero Caseiro", "Cantina da Nonna", "Sabor Mineiro", "Restaurante Bom Prato", "Comida de Vó", "Self-Service Delícia", "Restaurante Ponto Certo", "Espetinho do Chico"],
  hamburgueria: ["Burger House", "Smash do Bairro", "Hamburgueria Brasa", "Rock Burger", "Big Smash", "Burguer Artesanal 1910", "Chapa Quente", "Brothers Burger"],
  "açaí": ["Açaí da Praça", "Point do Açaí", "Açaí Mania", "Tropical Açaí", "Açaíteria Roxa", "Açaí no Copo", "Mundo do Açaí", "Açaí Express"],
  barbearia: ["Barbearia Navalha de Ouro", "Barber Shop do Léo", "Corte Fino", "Barbearia Old School", "Dom Barba", "Studio do Barbeiro", "Barbearia Raiz", "Black Beard Barber"],
};

const SITES = [null, null, null, "https://instagram.com/exemplo", null, "https://www.exemplo-site.com.br", "https://ifood.com.br/exemplo", null];

function pickNames(niche: string) {
  const n = niche.toLowerCase();
  const key = Object.keys(NAMES).find((k) => n.includes(k.slice(0, 5))) ?? "restaurante";
  return NAMES[key];
}

export function demoResults(niche: string, city: string, raioKm?: number): PlaceResult[] {
  const slug = `${niche}-${city}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return pickNames(niche).map((name, i) => {
    const fixo = i % 4 === 2;
    const phone = parseBrazilPhone(fixo ? `(11) 4000-00${10 + i}` : `(11) 90000-00${10 + i}`);
    const website = SITES[i % SITES.length];
    return {
      place_id: `demo-${slug}-${i}`,
      name,
      address: `Rua Exemplo, ${100 + i * 37} - Centro, ${city}`,
      ...phone,
      website,
      site_status: classifySite(website),
      rating: Math.round((3.8 + ((i * 7) % 12) / 10) * 10) / 10,
      reviews: 12 + ((i * 53) % 400),
      // Espalha os pontos em volta do centro de Santo André (só para o mapa de exemplo).
      lat: -23.6639 + Math.sin(i * 2.1 + slug.length) * 0.03,
      lng: -46.5383 + Math.cos(i * 1.7 + slug.length) * 0.035,
      distancia_km: raioKm ? Math.round(((i * 37) % (raioKm * 10)) + 3) / 10 : null,
      maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city}`)}`,
    };
  });
}
