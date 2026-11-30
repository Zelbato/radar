import { getConfig, gravarGuardado, lerGuardado } from "./settings";

/** Quantas chamadas ao Google Places o painel já fez no mês (horário de Brasília). */
interface UsoGoogle {
  mes: string; // "2026-11"
  chamadas: number;
}

export class LimiteGoogleError extends Error {
  constructor(limite: number) {
    super(
      `Você chegou no limite de ${limite} buscas no Google deste mês. ` +
        "A busca volta no dia 1º, ou aumente o limite em Configurações.",
    );
    this.name = "LimiteGoogleError";
  }
}

function mesAtual() {
  // Brasília = UTC-3 fixo.
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 7);
}

async function lerUso(): Promise<UsoGoogle> {
  const uso = await lerGuardado<UsoGoogle>("google_uso", { mes: mesAtual(), chamadas: 0 });
  return uso.mes === mesAtual() ? uso : { mes: mesAtual(), chamadas: 0 };
}

/** Para o painel mostrar "X de Y usadas". */
export async function usoGoogle() {
  const [uso, config] = await Promise.all([lerUso(), getConfig()]);
  return { ...uso, limite: config.google_limite_mes };
}

// Várias buscas rodam juntas (um tipo de negócio cada): a fila evita que duas leiam o mesmo número.
let fila: Promise<unknown> = Promise.resolve();

/**
 * Chame antes de cada chamada ao Google. Se o mês já chegou no limite, joga LimiteGoogleError
 * e o Google nem é chamado; senão, conta mais uma.
 */
export function gastarBuscaGoogle(): Promise<void> {
  const vez = fila.then(async () => {
    const [uso, config] = await Promise.all([lerUso(), getConfig()]);
    if (uso.chamadas >= config.google_limite_mes) throw new LimiteGoogleError(config.google_limite_mes);
    await gravarGuardado<UsoGoogle>("google_uso", { mes: uso.mes, chamadas: uso.chamadas + 1 });
  });
  fila = vez.catch(() => {});
  return vez;
}
