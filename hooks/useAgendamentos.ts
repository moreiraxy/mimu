"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { guardaNoCache, leDoCache } from "@/lib/cache-de-tela";
import { useEmpresa } from "@/hooks/useEmpresa";
import { instanteNoBrasil } from "@/lib/carteira";
import type { AgendamentoComCliente } from "@/types";

/**
 * O prefixo do id de uma TAREFA que aparece na agenda. A tela de detalhe
 * (/agenda/[id]) reconhece e manda para o Início, onde a tarefa se resolve.
 */
export const PREFIXO_TAREFA = "tarefa-";

/** Agendamentos da empresa entre [inicioISO, fimISO], com o cliente embutido. */
export function useAgendamentos(inicioISO: string, fimISO: string) {
  const { empresa, loading: carregandoEmpresa } = useEmpresa();
  const [supabase] = useState(() => createClient());
  /*
   * A chave inclui O INTERVALO, e não só a empresa: dia, semana e mês são
   * três buscas diferentes na mesma tela, e uma chave só faria a visão de mês
   * abrir com os agendamentos de um dia.
   */
  const chaveCache = `agendamentos:${empresa?.id ?? ""}:${inicioISO}:${fimISO}`;
  const [agendamentos, setAgendamentos] = useState<AgendamentoComCliente[]>(
    () => leDoCache<AgendamentoComCliente[]>(chaveCache) ?? [],
  );
  const [loading, setLoading] = useState(
    () => leDoCache<AgendamentoComCliente[]>(chaveCache) === undefined,
  );
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    // Esqueleto só quando não há o que mostrar; com dado em mão, a atualização
    // acontece por baixo e a tela não pisca. Ver lib/cache-de-tela.ts.
    if (leDoCache(chaveCache) === undefined) setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("agendamentos")
      .select("*, cliente:clientes(*)")
      .eq("empresa_id", empresa.id)
      .gte("data_hora", `${inicioISO}T00:00:00`)
      .lte("data_hora", `${fimISO}T23:59:59`)
      .order("data_hora", { ascending: true });

    if (fetchError) {
      setError("Não foi possível carregar a agenda.");
      setLoading(false);
      return;
    }

    /*
     * A AGENDA TAMBÉM MOSTRA AS TAREFAS COM HORA (28/11/2026).
     *
     * "pq as coisas da minha agenda n subiram ainda na mimu?" — tinham subido,
     * mas como tarefas: os compromissos do Orquestra (e as tarefas com
     * lembrete) moram em posto_pendencias, e esta tela só lia agendamentos.
     * Ela procurou na Agenda, que é onde agenda mora, e viu vazio.
     *
     * Só para quem tem o posto. Os limites vão em hora de Brasília: uma
     * tarefa das 22h é de hoje, mesmo sendo amanhã em UTC.
     */
    let tarefas: AgendamentoComCliente[] = [];
    if ((empresa.modulos_ativos ?? []).includes("posto")) {
      const { data: comHora } = await supabase
        .from("posto_pendencias")
        .select("id, titulo, detalhe, lembrar_em, cliente_id, criada_em, atualizada_em")
        .eq("empresa_id", empresa.id)
        .eq("status", "aberta")
        .gte("lembrar_em", instanteNoBrasil(inicioISO, "00:00"))
        .lte("lembrar_em", instanteNoBrasil(fimISO, "23:59"));
      tarefas = (comHora ?? []).map((t) => ({
        id: `${PREFIXO_TAREFA}${t.id}`,
        empresa_id: empresa.id,
        cliente_id: null,
        cliente: null,
        titulo: t.titulo,
        descricao: t.detalhe,
        valor_previsto: null,
        data_hora: t.lembrar_em!,
        duracao_minutos: 30,
        status: "confirmado",
        pagamento_registrado: false,
        transacao_id: null,
        created_at: t.criada_em,
        updated_at: t.atualizada_em,
        revertida_em: null,
        carteira_cliente_id: t.cliente_id,
        lembrete_enviado_em: null,
      })) as unknown as AgendamentoComCliente[];
    }

    const lista = [
      ...((data ?? []) as unknown as AgendamentoComCliente[]),
      ...tarefas,
    ].sort((a, b) => a.data_hora.localeCompare(b.data_hora));
    setAgendamentos(lista);
    guardaNoCache(chaveCache, lista);
    setLoading(false);
  }, [empresa, supabase, inicioISO, fimISO, chaveCache]);

  useEffect(() => {
    if (empresa) {
      carregar();
    } else if (!carregandoEmpresa) {
      setLoading(false);
    }
  }, [empresa, carregandoEmpresa, carregar]);

  return {
    agendamentos,
    loading: carregandoEmpresa || loading,
    error,
    refetch: carregar,
  };
}
