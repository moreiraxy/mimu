"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertCircle, Briefcase, CalendarDays, CheckCircle2, ChevronRight } from "lucide-react";
import { useCarteira } from "@/hooks/useCarteira";
import { useToast } from "@/hooks/useToast";
import { PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDataComDiaSemana, saudacaoPorHorario } from "@/lib/formatters";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import { grupoDaTarefa, partesNoBrasil, quandoCurto } from "@/lib/carteira";
import {
  AnotarTarefa,
  CARTAO,
  Iniciais,
  ListaDeTarefas,
  RostosEmpilhados,
  SeloEstagio,
  TITULO_SECAO,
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
/** A frase grande do topo, tirada dos números do dia. */
function fraseDoDia(hoje: number, atrasadas: number): string {
  if (atrasadas > 0 && hoje > 0) return `${hoje} para hoje e ${atrasadas} esperando.`;
  if (atrasadas > 0) return atrasadas === 1 ? "Uma coisa esperando por você." : `${atrasadas} coisas esperando por você.`;
  if (hoje === 1) return "Uma tarefa hoje. Dia leve.";
  if (hoje > 1) return `${hoje} tarefas hoje. Bora?`;
  return "Tudo em dia. Hora de adiantar.";
}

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
  // A próxima coisa com hora: reunião marcada na Mimu OU compromisso do
  // Orquestra / tarefa com lembrete — os dois são "agenda" para ela.
  const proxima =
    [
      ...reunioes.map((r) => ({ titulo: r.titulo, data_hora: r.data_hora })),
      ...tarefas
        .filter((t) => t.lembrar_em)
        .map((t) => ({ titulo: t.titulo, data_hora: t.lembrar_em! })),
    ]
      .filter((r) => new Date(r.data_hora) >= agora)
      .sort((a, b) => a.data_hora.localeCompare(b.data_hora))[0] ?? null;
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
      {/* A abertura das referências ("Good morning! / You're on a wave of
          productivity!"): a saudação pequena e lilás, e uma frase GRANDE e
          fina sobre o dia dela — dita a partir dos números, não enfeite. */}
      <header className="mb-7 pt-2 text-center lg:text-left">
        <p className="relative inline-block text-[16px] text-primary-forte">
          <span aria-hidden="true" className="absolute -left-2 -top-1 size-[3px] rounded-full bg-primary-forte/70" />
          {saudacaoPorHorario(agora)}!
          <span aria-hidden="true" className="absolute -right-2.5 top-0 size-[2px] rounded-full bg-primary-forte/70" />
          <span aria-hidden="true" className="absolute -bottom-1 right-6 size-[2px] rounded-full bg-primary-forte/50" />
        </p>
        <h1 className="mx-auto mt-2 max-w-[15ch] text-[38px] font-normal leading-[1.08] tracking-[-0.035em] text-escuro lg:mx-0 lg:max-w-none lg:text-[44px]">
          {fraseDoDia(conta.hoje, conta.atrasadas)}
        </h1>
      </header>

      {/* De relance. Cada widget leva para onde se resolve aquele número. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Widget
          aoTocar={() =>
            document.getElementById("fazer")?.scrollIntoView({ behavior: "smooth" })
          }
          icone={CheckCircle2}
          destaque
          rotulo="Para hoje"
          detalhe={formatDataComDiaSemana(agora)}
          valor={String(conta.hoje)}
          unidade={conta.hoje === 1 ? "tarefa" : "tarefas"}
        />
        <Widget
          aoTocar={() =>
            document.getElementById("fazer")?.scrollIntoView({ behavior: "smooth" })
          }
          icone={AlertCircle}
          rotulo="Atrasadas"
          tom={conta.atrasadas > 0 ? "laranja" : "ciano"}
          valor={String(conta.atrasadas)}
          unidade={conta.atrasadas === 1 ? "tarefa" : "tarefas"}
          detalhe={conta.atrasadas > 0 ? "pedem atenção" : "tudo em dia"}
        />
        <Widget
          href="/agenda"
          icone={CalendarDays}
          rotulo="Próximo"
          tom="roxo"
          valor={proxima ? partesNoBrasil(proxima.data_hora).hora : "—"}
          unidade={
            proxima
              ? quandoCurto({ lembrar_em: proxima.data_hora, prazo: null }, agora)?.split(" ")[0]
              : undefined
          }
          detalhe={proxima ? proxima.titulo : reunioesDeHoje.length === 0 ? "sem compromisso" : ""}
        />
        <Widget
          href="/carteira"
          icone={Briefcase}
          rotulo="Clientes"
          tom="rosa"
          valor={String(ativos.length)}
          unidade={ativos.length === 1 ? "ativo" : "ativos"}
          extra={<RostosEmpilhados nomes={ativos.map((c) => c.nome)} />}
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
          <div className="mb-2.5 flex items-baseline justify-between px-1">
            <p className={TITULO_SECAO}>Clientes</p>
            <Link href="/carteira" className="text-[14px] text-escuro">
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
                      <Iniciais nome={c.nome} className="size-9 text-[13px]" />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-escuro">
                        {c.nome}
                      </span>
                      <SeloEstagio status={c.status} />
                      {abertas > 0 && (
                        <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[12px] font-bold tabular-nums text-primary-text">
                          {abertas}
                        </span>
                      )}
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
