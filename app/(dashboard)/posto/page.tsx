"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertCircle, Briefcase, CalendarDays, CheckCircle2, ChevronRight } from "lucide-react";
import { useCarteira } from "@/hooks/useCarteira";
import { useToast } from "@/hooks/useToast";
import { PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDataComDiaSemana } from "@/lib/formatters";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import { grupoDaTarefa, partesNoBrasil } from "@/lib/carteira";
import {
  AnotarTarefa,
  CARTAO,
  ListaDeTarefas,
  ROTULO,
  SeloEstagio,
  Widget,
  adiamento,
} from "@/components/carteira/pecas";
import { cn } from "@/lib/utils";

/**
 * O INÍCIO — terceira versão desta tela (28/11/2026).
 *
 * A segunda era o painel de SDR: rotina das 9:30, roleta, seis números do
 * cargo e resumo para o gerente. Palavras dela: "aquele painel não me ajuda,
 * só me atrapalha (...) aquela parte de SDR, de cuidar de lead, você pode
 * tirar".
 *
 * O que ficou é o que ela pediu: os clientes que ela atende e o que fazer com
 * cada um, com lembrete no celular. Widgets em cima (de relance), a lista do
 * que fazer embaixo, agrupada pelo relógio, cada tarefa com o nome do cliente.
 */
export default function InicioPage() {
  const carteira = useCarteira();
  const { clientes, tarefas, reunioes, loading, error } = carteira;
  const { showToast } = useToast();
  const agora = new Date();
  const hoje = dataDeHojeNoBrasil(agora);

  const conta = useMemo(() => {
    const grupos = tarefas.map((t) => grupoDaTarefa(t, agora));
    return {
      atrasadas: grupos.filter((g) => g === "atrasadas").length,
      hoje: grupos.filter((g) => g === "hoje").length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefas]);

  const reunioesDeHoje = reunioes.filter(
    (r) => dataDeHojeNoBrasil(new Date(r.data_hora)) === hoje,
  );
  const proxima = reunioes.find((r) => new Date(r.data_hora) >= agora) ?? null;
  const ativos = clientes.filter((c) => c.status !== "encerrado");

  if (loading) {
    return (
      <div className="lg:mx-auto lg:max-w-5xl">
        <PageHeader title="Início" voltar={false} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-[22px]" />
          ))}
        </div>
        <Skeleton className="mt-4 h-64 w-full rounded-[22px]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="lg:mx-auto lg:max-w-5xl">
        <PageHeader title="Início" voltar={false} />
        <p className={cn(CARTAO, "p-5 text-sm text-escuro")}>{error}</p>
      </div>
    );
  }

  return (
    <div className="lg:mx-auto lg:max-w-5xl">
      <PageHeader title="Início" voltar={false} />
      <p className="-mt-4 mb-4 text-[13px] text-neutro-muted">
        {formatDataComDiaSemana(agora)}
      </p>

      {/* De relance. Cada widget leva para onde se resolve aquele número. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Widget
          aoTocar={() =>
            document.getElementById("fazer")?.scrollIntoView({ behavior: "smooth" })
          }
          icone={CheckCircle2}
          rotulo="Hoje"
          valor={String(conta.hoje)}
          detalhe={conta.hoje === 1 ? "tarefa" : "tarefas"}
        />
        <Widget
          aoTocar={() =>
            document.getElementById("fazer")?.scrollIntoView({ behavior: "smooth" })
          }
          icone={AlertCircle}
          rotulo="Atrasadas"
          valor={String(conta.atrasadas)}
          detalhe={conta.atrasadas > 0 ? "pedem atenção" : "tudo em dia"}
          alerta={conta.atrasadas > 0}
        />
        <Widget
          href="/agenda"
          icone={CalendarDays}
          rotulo="Agenda"
          valor={proxima ? partesNoBrasil(proxima.data_hora).hora : "—"}
          detalhe={
            proxima
              ? `${dataDeHojeNoBrasil(new Date(proxima.data_hora)) === hoje ? "hoje" : "próxima"} · ${proxima.titulo}`
              : reunioesDeHoje.length === 0
                ? "sem reunião"
                : ""
          }
        />
        <Widget
          href="/carteira"
          icone={Briefcase}
          rotulo="Clientes"
          valor={String(ativos.length)}
          detalhe="na carteira"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div id="fazer" className="flex flex-col gap-4">
          <AnotarTarefa clientes={ativos} onCriar={carteira.criarTarefa} />
          <ListaDeTarefas
            tarefas={tarefas}
            clientes={clientes}
            vazio="Nada para fazer. Anote acima e escolha quando lembrar."
            onConcluir={async (id) => {
              const ok = await carteira.concluirTarefa(id);
              if (!ok) showToast("Não consegui concluir.");
            }}
            onApagar={async (id) => {
              const ok = await carteira.apagarTarefa(id);
              if (!ok) showToast("Não consegui apagar.");
            }}
            onAdiar={async (t, para) => {
              const { lembrarEm, prazo } = adiamento(para);
              const ok = await carteira.remarcarTarefa(t.id, lembrarEm, prazo);
              showToast(ok ? "Adiado." : "Não consegui adiar.");
            }}
          />
        </div>

        {/* Os clientes, de relance: quem tem coisa em aberto. */}
        <aside>
          <div className="mb-2 flex items-center justify-between px-1">
            <p className={ROTULO}>Clientes</p>
            <Link href="/carteira" className="text-[12px] font-bold text-escuro">
              Ver todos
            </Link>
          </div>
          {ativos.length === 0 ? (
            <Link
              href="/carteira?novo=1"
              className={cn(CARTAO, "block px-5 py-6 text-center text-[14px] text-neutro-muted")}
            >
              Cadastre seu primeiro cliente
            </Link>
          ) : (
            <ul className={cn(CARTAO, "px-4")}>
              {ativos.slice(0, 8).map((c) => {
                const abertas = tarefas.filter((t) => t.cliente_id === c.id).length;
                return (
                  <li key={c.id} className="border-b border-neutro-border last:border-b-0">
                    <Link href={`/carteira/${c.id}`} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-escuro">
                        {c.nome}
                      </span>
                      <SeloEstagio status={c.status} />
                      <span className="w-6 text-right text-[13px] tabular-nums text-neutro-muted">
                        {abertas || ""}
                      </span>
                      <ChevronRight className="size-4 text-neutro-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
