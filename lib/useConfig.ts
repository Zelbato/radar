"use client";

import { useEffect, useState } from "react";
import { CONFIG_PADRAO, type Config } from "./config";

let cache: Config | null = null;

/** Configurações salvas, para usar nas telas. Enquanto carrega, usa o padrão. */
export function useConfig(): Config {
  const [config, setConfig] = useState<Config>(cache ?? CONFIG_PADRAO);
  useEffect(() => {
    fetch("/api/configuracoes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.config) {
          cache = d.config;
          setConfig(d.config);
        }
      })
      .catch(() => {});
  }, []);
  return config;
}

/** Depois de salvar na tela Configurações, as outras telas já pegam o valor novo. */
export function atualizarCacheConfig(config: Config) {
  cache = config;
}
