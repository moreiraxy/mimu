"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Check, Clock, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { limpaCache } from "@/lib/cache-de-tela";
import { PREFIXO_TAREFA } from "@/hooks/useAgendamentos";
import { useToast } from "@/hooks/useToast";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import type { AgendamentoComCliente } from "@/types";
import { cn } from "@/lib/utils";

/**
 * O COMPROMISSO ABRE NA PRÓPRIA AGENDA (28/11/2026).
 *
 * "eu preciso dar o clique em cima e aparecer na mesma tela a tarefa, não
 * direcionar para outra!!!". Antes, tocar levava para /agenda/[id] — e, nas
 * tarefas e compromissos do Orquestra, de lá para o Início, que é o "bugado"
 * que ela viu. Agora é uma folha por cima da agenda, com o que se faz com o
 * compromisso sem sair dela.
 */

export const ehTarefa = (item: { id: string }) => item.id.startsWith(PREFIXO_TAREFA);

/** Cor do bloco: roxo (primary) para reunião, rosa-orquídea para tarefa/compromisso do Orquestra. */
export function corDoItem(item: AgendamentoComCliente): string {
  if (ehTarefa(item)) return "bg-[#E056C9]/15 border-[#E056C9]/50 text-escuro";
  if (item.status === "concluido") return "bg-escuro/[0.04] border-escuro/15 text-neutro-muted line-through";
  if (item.status === "nao_compareceu") return "bg-erro-light border-erro/40 text-erro-texto";
  return "bg-primary/15 border-primary/50 text-escuro";
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function DetalheDoItem({
  item,
  onFechar,
  onMudou,
}: {
  item: AgendamentoComCliente;
  onFechar: () => void;
  onMudou: () => void;
}) {
  const [supabase] = useState(() => createClient());
  const { showToast } = useToast();
  const [cliente, setCliente] = useState<string | null>(item.cliente?.nome ?? null);
  const [ocupado, setOcupado] = useState(false);
  const tarefa = ehTarefa(item);
  const idReal = tarefa ? item.id.slice(PREFIXO_TAREFA.length) : item.id;
  const carteiraId = (item as unknown as { carteira_cliente_id?: string | null }).carteira_cliente_id;

  useEffect(() => {
    if (!carteiraId) return;
    supabase
      .from("carteira_clientes")
      .select("nome")
      .eq("id", carteiraId)
      .maybeSingle()
      .then(({ data }) => data && setCliente(data.nome));
  }, [carteiraId, supabase]);

  // Esc fecha, como qualquer folha.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [onFechar]);

  async function agir(acao: "concluir" | "adiar" | "apagar") {
    setOcupado(true);
    let erro: unknown = null;
    if (tarefa) {
      const mudancas =
        acao === "concluir"
          ? { status: "feita" as const, concluida_em: new Date().toISOString() }
          : acao === "apagar"
            ? { status: "descartada" as const }
            : (() => {
                const d = new Date(Date.now() + 3600_000);
                return { lembrar_em: d.toISOString(), prazo: dataDeHojeNoBrasil(d), lembrete_enviado_em: null };
              })();
      ({ error: erro } = await supabase.from("posto_pendencias").update(mudancas).eq("id", idReal));
    } else if (acao === "concluir") {
      ({ error: erro } = await supabase.from("agendamentos").update({ status: "concluido" }).eq("id", idReal));
    } else if (acao === "apagar") {
      ({ error: erro } = await supabase.from("agendamentos").delete().eq("id", idReal));
    } else {
      const novo = new Date(new Date(item.data_hora).getTime() + 3600_000).toISOString();
      ({ error: erro } = await supabase
        .from("agendamentos")
        .update({ data_hora: novo, lembrete_enviado_em: null })
        .eq("id", idReal));
    }
    setOcupado(false);
    if (erro) {
      showToast("Não consegui salvar.");
      return;
    }
    limpaCache();
    showToast(acao === "concluir" ? "Concluído." : acao === "apagar" ? "Apagado." : "Adiado 1 hora.");
    onMudou();
    onFechar();
  }

  const fim = item.duracao_minutos
    ? hora(new Date(new Date(item.data_hora).getTime() + item.duracao_minutos * 60_000).toISOString())
    : null;
  const dia = new Date(item.data_hora).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
      onClick={onFechar}
      role="presentation"
    >
      <div
        role="dialog"
        aria-label={item.titulo}
        onClick={(e) => e.stopPropagation()}
        className="vidro w-full max-w-[460px] rounded-t-[28px] p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-[28px]"
      >
        <div className="mb-3 flex items-start gap-3">
          <span
            className={cn(
              "mt-1 size-3 shrink-0 rounded-full",
              tarefa ? "bg-[#E056C9]" : "bg-primary",
            )}
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-bold leading-snug text-escuro">{item.titulo}</h2>
            <p className="mt-0.5 text-[14px] capitalize text-neutro-muted">{dia}</p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onFechar}
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-escuro/[0.06] text-escuro"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 rounded-[18px] bg-escuro/[0.04] p-4 text-[15px] text-escuro">
          <p className="flex items-center gap-2">
            {tarefa ? <Bell className="size-4 text-[#E056C9]" /> : <Clock className="size-4 text-primary-forte" />}
            <span className="font-bold tabular-nums">{hora(item.data_hora)}</span>
            {!tarefa && fim && <span className="text-neutro-muted">até {fim}</span>}
            <span className="ml-auto rounded-full bg-escuro/[0.06] px-2 py-0.5 text-[11px] font-bold text-neutro-muted">
              {tarefa ? "Tarefa" : "Reunião"}
            </span>
          </p>
          {cliente && (
            <p className="text-[14px]">
              <span className="text-neutro-muted">Cliente · </span>
              {carteiraId ? (
                <Link href={`/carteira/${carteiraId}`} className="font-bold text-primary-forte">
                  {cliente}
                </Link>
              ) : (
                <span className="font-bold">{cliente}</span>
              )}
            </p>
          )}
          {item.descricao && (
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-escuro">{item.descricao}</p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={ocupado}
            onClick={() => agir("concluir")}
            className="flex h-12 flex-col items-center justify-center rounded-[16px] bg-primary text-[12px] font-bold text-primary-text disabled:opacity-50"
          >
            <Check className="size-4" /> Concluir
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => agir("adiar")}
            className="flex h-12 flex-col items-center justify-center rounded-[16px] bg-primary-light text-[12px] font-bold text-primary-forte disabled:opacity-50"
          >
            <Clock className="size-4" /> Adiar 1h
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => agir("apagar")}
            className="flex h-12 flex-col items-center justify-center rounded-[16px] bg-erro-light text-[12px] font-bold text-erro-texto disabled:opacity-50"
          >
            <Trash2 className="size-4" /> Apagar
          </button>
        </div>
      </div>
    </div>
  );
}
