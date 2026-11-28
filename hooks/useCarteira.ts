"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { guardaNoCache, leDoCache, limpaCache } from "@/lib/cache-de-tela";
import { useEmpresa } from "@/hooks/useEmpresa";
import type { ClienteDaCarteira, Tarefa } from "@/lib/carteira";
import type { Database, StatusCarteira } from "@/types/database";

export type Reuniao = Pick<
  Database["public"]["Tables"]["agendamentos"]["Row"],
  "id" | "titulo" | "descricao" | "data_hora" | "duracao_minutos" | "carteira_cliente_id"
>;

export interface NovaTarefa {
  titulo: string;
  clienteId?: string | null;
  /** Instante ISO do lembrete. Nulo = sem hora. */
  lembrarEm?: string | null;
  /** "AAAA-MM-DD" quando há dia sem hora. */
  prazo?: string | null;
  detalhe?: string | null;
}

export interface NovoCliente {
  nome: string;
  status?: StatusCarteira;
  contato_nome?: string | null;
  contato_telefone?: string | null;
  contato_email?: string | null;
  site?: string | null;
  valor_mensal?: number | null;
  notas?: string | null;
}

interface Bruto {
  clientes: ClienteDaCarteira[];
  tarefas: Tarefa[];
  reunioes: Reuniao[];
}

const VAZIO: Bruto = { clientes: [], tarefas: [], reunioes: [] };

/**
 * A carteira inteira numa ida: clientes, tarefas em aberto e reuniões dos
 * próximos 30 dias.
 *
 * Uma pessoa com uma dúzia de clientes e algumas dezenas de tarefas cabe numa
 * leitura só — e assim o Início, a lista e a ficha do cliente leem o mesmo
 * dado, sem uma tela mostrar uma coisa e a outra, outra.
 */
export function useCarteira() {
  const { empresa, loading: carregandoEmpresa } = useEmpresa();
  const [supabase] = useState(() => createClient());
  const chave = `carteira:${empresa?.id ?? ""}`;
  const [bruto, setBruto] = useState<Bruto>(() => leDoCache(chave) ?? VAZIO);
  const [loading, setLoading] = useState(() => leDoCache(chave) === undefined);
  const [error, setError] = useState<string | null>(null);

  /*
   * Toda escrita passa por aqui depois: as outras telas (agenda, Início)
   * guardam cópia em cache, e sem limpar mostrariam a tarefa que já saiu.
   */
  const depoisDeGravar = useCallback(() => limpaCache(), []);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    setError(null);
    const agora = new Date();
    const ate = new Date(agora.getTime() + 30 * 24 * 3600 * 1000);

    const [clientes, tarefas, reunioes] = await Promise.all([
      supabase
        .from("carteira_clientes")
        .select("*")
        .eq("empresa_id", empresa.id)
        .order("nome"),
      supabase
        .from("posto_pendencias")
        .select("*")
        .eq("empresa_id", empresa.id)
        .eq("status", "aberta"),
      supabase
        .from("agendamentos")
        .select("id, titulo, descricao, data_hora, duracao_minutos, carteira_cliente_id")
        .eq("empresa_id", empresa.id)
        .gte("data_hora", new Date(agora.getTime() - 3 * 3600 * 1000).toISOString())
        .lte("data_hora", ate.toISOString())
        .order("data_hora"),
    ]);

    if (clientes.error || tarefas.error || reunioes.error) {
      setError("Não consegui carregar seus clientes.");
      setLoading(false);
      return;
    }

    const dados: Bruto = {
      clientes: (clientes.data ?? []) as ClienteDaCarteira[],
      tarefas: (tarefas.data ?? []) as Tarefa[],
      reunioes: (reunioes.data ?? []) as Reuniao[],
    };
    setBruto(dados);
    guardaNoCache(chave, dados);
    setLoading(false);
  }, [empresa, supabase, chave]);

  useEffect(() => {
    if (empresa) carregar();
    else if (!carregandoEmpresa) setLoading(false);
  }, [empresa, carregandoEmpresa, carregar]);

  // ---------------------------------------------------------------- clientes

  const criarCliente = useCallback(
    async (novo: NovoCliente): Promise<ClienteDaCarteira | null> => {
      if (!empresa) return null;
      const { data, error: erro } = await supabase
        .from("carteira_clientes")
        .insert({ ...novo, empresa_id: empresa.id })
        .select("*")
        .single();
      if (erro || !data) return null;
      depoisDeGravar();
      await carregar();
      return data as ClienteDaCarteira;
    },
    [empresa, supabase, carregar, depoisDeGravar],
  );

  const atualizarCliente = useCallback(
    async (id: string, mudancas: Partial<NovoCliente>) => {
      setBruto((a) => ({
        ...a,
        clientes: a.clientes.map((c) => (c.id === id ? { ...c, ...mudancas } : c)),
      }));
      const { error: erro } = await supabase
        .from("carteira_clientes")
        .update(mudancas)
        .eq("id", id);
      if (erro) await carregar();
      else depoisDeGravar();
      return !erro;
    },
    [supabase, carregar, depoisDeGravar],
  );

  const apagarCliente = useCallback(
    async (id: string) => {
      const { error: erro } = await supabase
        .from("carteira_clientes")
        .delete()
        .eq("id", id);
      depoisDeGravar();
      await carregar();
      return !erro;
    },
    [supabase, carregar, depoisDeGravar],
  );

  // ----------------------------------------------------------------- tarefas

  const criarTarefa = useCallback(
    async (nova: NovaTarefa) => {
      if (!empresa) return false;
      const { error: erro } = await supabase.from("posto_pendencias").insert({
        empresa_id: empresa.id,
        titulo: nova.titulo,
        detalhe: nova.detalhe ?? null,
        cliente_id: nova.clienteId ?? null,
        lembrar_em: nova.lembrarEm ?? null,
        prazo: nova.prazo ?? null,
        tipo: "tarefa",
        frente: "produto",
      });
      if (!erro) {
        depoisDeGravar();
        await carregar();
      }
      return !erro;
    },
    [empresa, supabase, carregar, depoisDeGravar],
  );

  /** Otimista: o risco some no toque. */
  const concluirTarefa = useCallback(
    async (id: string) => {
      setBruto((a) => ({ ...a, tarefas: a.tarefas.filter((t) => t.id !== id) }));
      const { error: erro } = await supabase
        .from("posto_pendencias")
        .update({ status: "feita", concluida_em: new Date().toISOString() })
        .eq("id", id);
      if (erro) await carregar();
      else depoisDeGravar();
      return !erro;
    },
    [supabase, carregar, depoisDeGravar],
  );

  const apagarTarefa = useCallback(
    async (id: string) => {
      setBruto((a) => ({ ...a, tarefas: a.tarefas.filter((t) => t.id !== id) }));
      const { error: erro } = await supabase
        .from("posto_pendencias")
        .update({ status: "descartada" })
        .eq("id", id);
      if (erro) await carregar();
      else depoisDeGravar();
      return !erro;
    },
    [supabase, carregar, depoisDeGravar],
  );

  /** Adiar ou mudar a hora: o lembrete volta a valer. */
  const remarcarTarefa = useCallback(
    async (id: string, lembrarEm: string | null, prazo: string | null) => {
      const { error: erro } = await supabase
        .from("posto_pendencias")
        .update({ lembrar_em: lembrarEm, prazo, lembrete_enviado_em: null })
        .eq("id", id);
      depoisDeGravar();
      await carregar();
      return !erro;
    },
    [supabase, carregar, depoisDeGravar],
  );

  // ---------------------------------------------------------------- reuniões

  const marcarReuniao = useCallback(
    async (r: {
      titulo: string;
      dataHora: string;
      duracaoMinutos: number;
      clienteId: string | null;
      descricao?: string | null;
    }) => {
      if (!empresa) return false;
      const { error: erro } = await supabase.from("agendamentos").insert({
        empresa_id: empresa.id,
        titulo: r.titulo,
        descricao: r.descricao ?? null,
        data_hora: r.dataHora,
        duracao_minutos: r.duracaoMinutos,
        carteira_cliente_id: r.clienteId,
        status: "confirmado",
      });
      if (!erro) {
        depoisDeGravar();
        await carregar();
      }
      return !erro;
    },
    [empresa, supabase, carregar, depoisDeGravar],
  );

  return {
    ...bruto,
    loading,
    error,
    recarregar: carregar,
    criarCliente,
    atualizarCliente,
    apagarCliente,
    criarTarefa,
    concluirTarefa,
    apagarTarefa,
    remarcarTarefa,
    marcarReuniao,
  };
}
