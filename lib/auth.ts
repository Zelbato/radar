export const AUTH_COOKIE = "radar_auth";

/** Valor do cookie de login: hash da senha, para não guardar a senha em si. */
export async function authToken(senha: string) {
  const data = new TextEncoder().encode(`radar:${senha}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
