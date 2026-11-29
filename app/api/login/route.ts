import { NextResponse } from "next/server";
import { AUTH_COOKIE, authToken } from "@/lib/auth";

export async function POST(req: Request) {
  const senha = process.env.PAINEL_SENHA;
  if (!senha) {
    return NextResponse.json(
      { error: "Configure a variável PAINEL_SENHA na Vercel antes de entrar." },
      { status: 500 },
    );
  }
  const body = (await req.json().catch(() => ({}))) as { senha?: string };
  if (body.senha !== senha) {
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, await authToken(senha), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
