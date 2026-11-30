"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Shell";
import { Button, Notice } from "@/components/ui";

export default function Entrar() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErro("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha }),
    });
    setLoading(false);
    if (res.ok) router.replace("/inicio");
    else setErro(((await res.json()) as { error: string }).error);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <Logo />
        <h1 className="mt-6 text-xl font-bold">Entrar no painel</h1>
        <p className="mt-1 text-sm text-muted">Digite a senha que você configurou.</p>
        <label className="mt-6 block text-sm font-medium" htmlFor="senha">
          Senha
        </label>
        <input
          id="senha"
          type="password"
          autoFocus
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="mt-1.5 h-12 w-full rounded-xl border border-line bg-bg px-4 outline-none focus:border-brand"
        />
        {erro && (
          <div className="mt-4">
            <Notice tone="red">{erro}</Notice>
          </div>
        )}
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={!senha || loading}>
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </form>
    </div>
  );
}
