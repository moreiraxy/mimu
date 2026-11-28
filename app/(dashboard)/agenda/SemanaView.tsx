"use client";

import { useMemo, useState } from "react";
import { paraISOLocal } from "@/lib/utils";
import { useAgendamentos } from "@/hooks/useAgendamentos";
import { Skeleton } from "@/components/ui/Skeleton";
import { GradeDeHorario } from "./GradeDeHorario";
import { DetalheDoItem, corDoItem } from "./DetalheDoItem";
import type { AgendamentoComCliente } from "@/types";
import { cn } from "@/lib/utils";

function inicioDaSemana(referencia: Date): Date {
  const dia = new Date(referencia);
  const offset = (dia.getDay() + 6) % 7; // 0 = segunda
  dia.setDate(dia.getDate() - offset);
  dia.setHours(0, 0, 0, 0);
  return dia;
}

/**
 * A semana no formato do Google Agenda: sete colunas sobre a régua das horas.
 *
 * O QUE ESTAVA AQUI ANTES eram duas coisas empilhadas — uma fita de sete
 * botões com bolinhas e, embaixo, a lista dos agendamentos agrupados por dia.
 * Ela respondia "quantos" e nunca "quando": para saber se a quarta às 15h
 * estava livre era preciso tocar na quarta, trocar de visão e ler a lista.
 *
 * Palavras dela: "a agenda deve ser igual ao sistema do google agendas, e a
 * visualização tb". A grade responde a pergunta inteira de uma vez, porque o
 * VAZIO tem altura — e é no vazio que se marca.
 *
 * A fita de dias não sumiu: virou o cabeçalho da própria grade, com o número
 * do dia e o círculo no hoje (ver GradeDeHorario).
 *
 * `onSelecionarDia` ficou no lugar por compatibilidade com a tela que monta
 * esta visão, mas não há mais o que tocar para "abrir o dia": o dia já está
 * aberto. Tocar num evento vai para ele; tocar no vazio abre o formulário com
 * a data e a hora daquele ponto.
 */
export function SemanaView({
  dataReferencia,
  onSelecionarDia,
}: {
  dataReferencia: string;
  onSelecionarDia?: (dataISO: string) => void;
}) {
  const inicio = inicioDaSemana(new Date(`${dataReferencia}T00:00:00`));
  const inicioISO = paraISOLocal(inicio);
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 6);
  const fimISO = paraISOLocal(fim);

  const { agendamentos, loading, refetch } = useAgendamentos(inicioISO, fimISO);
  const [aberto, setAberto] = useState<AgendamentoComCliente | null>(null);

  const dias = useMemo(() => {
    const primeiro = new Date(`${inicioISO}T00:00:00`);
    return Array.from({ length: 7 }, (_, i) => {
      const dia = new Date(primeiro);
      dia.setDate(dia.getDate() + i);
      return dia;
    });
  }, [inicioISO]);

  if (loading) {
    return <Skeleton className="h-[60vh] w-full rounded-[10px]" />;
  }

  /*
   * NO CELULAR, A SEMANA É LISTA POR DIA (28/11/2026): "as informações no
   * diário e semanal saem cortadas". Sete colunas num celular dão ~45px por
   * dia, e nenhum título cabe. A grade fica para o computador.
   */
  return (
    <>
      {aberto && (
        <DetalheDoItem item={aberto} onFechar={() => setAberto(null)} onMudou={refetch} />
      )}
      <div className="flex flex-col gap-3 lg:hidden">
        {dias.map((dia) => {
          const iso = paraISOLocal(dia);
          const doDia = agendamentos.filter((a) => paraISOLocal(new Date(a.data_hora)) === iso);
          const ehHoje = iso === paraISOLocal(new Date());
          return (
            <section key={iso} className="vidro-card rounded-[20px] p-3">
              <button
                type="button"
                onClick={() => onSelecionarDia?.(iso)}
                className="mb-1 flex w-full items-center gap-2 px-1 text-left"
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-[14px] font-bold tabular-nums",
                    ehHoje ? "bg-primary text-primary-text" : "bg-escuro/[0.06] text-escuro",
                  )}
                >
                  {dia.getDate()}
                </span>
                <span className="text-[14px] font-bold capitalize text-escuro">
                  {dia.toLocaleDateString("pt-BR", { weekday: "long" })}
                </span>
                <span className="ml-auto text-[12px] text-neutro-muted">
                  {doDia.length === 0 ? "livre" : doDia.length}
                </span>
              </button>
              {doDia.length > 0 && (
                <ul className="mt-1 flex flex-col gap-1.5">
                  {doDia.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setAberto(item)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-[12px] border-l-[3px] px-3 py-2.5 text-left",
                          corDoItem(item),
                        )}
                      >
                        <span className="w-11 shrink-0 text-[13px] font-bold tabular-nums">
                          {new Date(item.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-[14px] leading-snug">
                          {item.titulo}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <div className="hidden lg:block">
        <GradeDeHorario dias={dias} agendamentos={agendamentos} onMudou={refetch} />
      </div>
    </>
  );
}
