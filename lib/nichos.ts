/** Tipos de negócio que aparecem como botões na Busca e em "Adicionar cliente". */
export interface Nicho {
  nome: string;
  emoji: string;
}

export const GRUPOS_NICHOS: { grupo: string; nichos: Nicho[] }[] = [
  {
    grupo: "Comida",
    nichos: [
      { nome: "Pizzaria", emoji: "🍕" },
      { nome: "Lanchonete", emoji: "🥪" },
      { nome: "Hamburgueria", emoji: "🍔" },
      { nome: "Salgados", emoji: "🥟" },
      { nome: "Restaurante", emoji: "🍽️" },
      { nome: "Marmitaria", emoji: "🍱" },
      { nome: "Açaí", emoji: "🍧" },
      { nome: "Doceria", emoji: "🧁" },
      { nome: "Padaria", emoji: "🥖" },
      { nome: "Cafeteria", emoji: "☕" },
      { nome: "Sorveteria", emoji: "🍦" },
    ],
  },
  {
    grupo: "Beleza",
    nichos: [
      { nome: "Barbearia", emoji: "💈" },
      { nome: "Salão de beleza", emoji: "💇" },
      { nome: "Clínica de estética", emoji: "✨" },
      { nome: "Manicure", emoji: "💅" },
      { nome: "Estúdio de tatuagem", emoji: "🖋️" },
    ],
  },
  {
    grupo: "Saúde",
    nichos: [
      { nome: "Clínica odontológica", emoji: "🦷" },
      { nome: "Fisioterapia", emoji: "🩺" },
      { nome: "Psicólogo", emoji: "🧠" },
      { nome: "Nutricionista", emoji: "🥗" },
      { nome: "Clínica veterinária", emoji: "🐾" },
      { nome: "Academia", emoji: "🏋️" },
    ],
  },
  {
    grupo: "Serviços e lojas",
    nichos: [
      { nome: "Pet shop", emoji: "🐶" },
      { nome: "Oficina mecânica", emoji: "🔧" },
      { nome: "Lava-rápido", emoji: "🚗" },
      { nome: "Advogado", emoji: "⚖️" },
      { nome: "Contabilidade", emoji: "📊" },
      { nome: "Imobiliária", emoji: "🏠" },
      { nome: "Floricultura", emoji: "💐" },
      { nome: "Ótica", emoji: "👓" },
      { nome: "Loja de roupas", emoji: "👗" },
    ],
  },
];

export const NICHOS: Nicho[] = GRUPOS_NICHOS.flatMap((g) => g.nichos);
