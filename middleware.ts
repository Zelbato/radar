import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authToken } from "@/lib/auth";

export async function middleware(req: NextRequest) {
  const senha = process.env.PAINEL_SENHA;
  const { pathname } = req.nextUrl;
  // A Meta chama o webhook sem senha; ele se protege pela assinatura (veja a rota).
  // O cron das abordagens automáticas se protege pelo CRON_SECRET.
  if (
    pathname.startsWith("/entrar") ||
    pathname.startsWith("/api/login") ||
    pathname.startsWith("/api/whatsapp/webhook") ||
    pathname.startsWith("/api/agenda/cron")
  ) {
    return NextResponse.next();
  }

  // Sem senha configurada: liberado só fora da Vercel (no seu computador).
  if (!senha) {
    if (!process.env.VERCEL) return NextResponse.next();
    return deny(req);
  }

  if (req.cookies.get(AUTH_COOKIE)?.value === (await authToken(senha))) return NextResponse.next();
  return deny(req);
}

function deny(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Faça login no painel." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/entrar", req.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
