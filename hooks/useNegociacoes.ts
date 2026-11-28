"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { limpaCache } from "@/lib/cache-de-tela";
import { useEmpresa } from "@/hooks/useEmpresa";
import { ETAPAS, type EtapaNegociacao, type Negociacao } from "@/lib/financas-crm";

export interface NovaNegociacao {
  titulo: string;
  valor: number;
  recorrente: boolean;
  etapa: EtapaNegociacao;
  clienteId: string | null;
  previsao: string | null;
}

/** O funil de vendas: listar, criar, mover de etapa, apagar. */
export function useNegociacoes() {
  const { empresa } = useEmpresa();
  const [supabase] = useState(() => createClient());
  const [negociacoes, setNegociacoes] = useState<Negociacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    const { data, error: e } = await supabase
      .from("negociacoes")
      .select("*")
      .eq("empresa_id", empresa.id)
      .order("criado_em", { ascending: false });
    if (e) setError("Não consegui carregar as negociações.");
    else setNegociacoes((data ?? []) as Negociacao[]);
    setLoading(false);
  }, [empresa, supabase]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const criar = useCallback(
    async (n: NovaNegociacao) => {
      if (!empresa) return false;
      const { error: e } = await supabase.from("negociacoes").insert({
        empresa_id: empresa.id,
        titulo: n.titulo,
        valor: n.valor,
        recorrente: n.recorrente,
        etapa: n.etapa,
        probabilidade: ETAPAS.find((x) => x.id === n.etapa)?.chance ?? 20,
        cliente_id: n.clienteId,
        previsao: n.previsao,
      });
      limpaCache();
      await carregar();
      return !e;
    },
    [empresa, supabase, carregar],
  );

  /** Mudar de etapa ajusta a chance para a da etapa, e marca quando fechou. */
  const mover = useCallback(
    async (id: string, etapa: EtapaNegociacao) => {
      const chance = ETAPAS.find((x) => x.id === etapa)?.chance ?? 0;
      const fechada = etapa === "ganho" || etapa === "perdido";
      setNegociacoes((a) =>
        a.map((n) => (n.id === id ? { ...n, etapa, probabilidade: chance } : n)),
      );
      const { error: e } = await supabase
        .from("negociacoes")
        .update({
          etapa,
          probabilidade: chance,
          fechada_em: fechada ? new Date().toISOString() : null,
        })
        .eq("id", id);
      limpaCache();
      await carregar();
      return !e;
    },
    [supabase, carregar],
  );

  const apagar = useCallback(
    async (id: string) => {
      setNegociacoes((a) => a.filter((n) => n.id !== id));
      const { error: e } = await supabase.from("negociacoes").delete().eq("id", id);
      limpaCache();
      if (e) await carregar();
      return !e;
    },
    [supabase, carregar],
  );

  return { negociacoes, loading, error, criar, mover, apagar };
}
