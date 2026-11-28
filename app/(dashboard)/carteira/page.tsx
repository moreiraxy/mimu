"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Bell, ChevronRight, Plus, Search } from "lucide-react";
import { useCarteira } from "@/hooks/useCarteira";
import { useToast } from "@/hooks/useToast";
import { PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { ESTAGIOS, ordenarTarefas, quandoCurto } from "@/lib/carteira";
import { CAMPO, CARTAO, Iniciais, ROTULO, SeloEstagio } from "@/components/carteira/pecas";
import type { StatusCarteira } from "@/types/database";
import { cn } from "@/lib/utils";

/**
 * A carteira: todos os clientes que ela atende, numa tabela de CRM.
 *
 * Cada linha responde "o que eu preciso fazer com esse cliente?" sem abrir a
 * ficha: quantas tarefas em aberto e qual é a próxima, com o quando.
 */
export default function CarteiraPage() {
  return (
    <Suspense>
      <Carteira />
    </Suspense>
  );
}

function Carteira() {
  const { clientes, tarefas, loading, criarCliente } = useCarteira();
  const { showToast } = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<StatusCarteira | "todos">("todos");
  const [novo, setNovo] = useState(params.get("novo") === "1");
  const [nome, setNome] = useState("");
  const [estagio, setEstagio] = useState<StatusCarteira>("ativo");

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return clientes
      .filter((c) => filtro === "todos" || c.status === filtro)
      .filter(
        (c) =>
          !termo ||
          c.nome.toLowerCase().includes(termo) ||
          (c.contato_nome ?? "").toLowerCase().includes(termo),
      )
      .map((c) => {
        const delas = ordenarTarefas(tarefas.filter((t) => t.cliente_id === c.id));
        return { cliente: c, abertas: delas.length, proxima: delas[0] ?? null };
      });
  }, [clientes, tarefas, busca, filtro]);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    const criado = await criarCliente({ nome: nome.trim(), status: estagio });
    if (!criado) {
      showToast("Não consegui cadastrar.");
      return;
    }
    router.push(`/carteira/${criado.id}`);
  }

  return (
    <div className="lg:mx-auto lg:max-w-5xl">
      <PageHeader
        title="Clientes"
        voltar={false}
        action={
          <button
            type="button"
            onClick={() => setNovo((v) => !v)}
            className="flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-primary-text shadow-[0_6px_20px_-8px_rgba(10,132,255,0.7)]"
          >
            <Plus className="size-4" /> Cliente
          </button>
        }
      />

      {novo && (
        <form onSubmit={cadastrar} className={cn(CARTAO, "mb-4 flex flex-col gap-3 p-4 sm:flex-row")}>
          <input
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do cliente"
            className={CAMPO}
          />
          <select
            value={estagio}
            onChange={(e) => setEstagio(e.target.value as StatusCarteira)}
            className={cn(CAMPO, "sm:w-44")}
            aria-label="Estágio"
          >
            {ESTAGIOS.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-11 shrink-0 rounded-[12px] bg-primary px-5 text-[14px] font-bold text-primary-text"
          >
            Cadastrar
          </button>
        </form>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className={cn(CARTAO, "flex flex-1 items-center gap-2 px-4 py-2.5")}>
          <Search className="size-4 text-neutro-muted" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente"
            className="min-w-0 flex-1 bg-transparent text-base text-escuro outline-none placeholder:text-neutro-muted md:text-sm"
          />
        </label>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:pb-0">
          {[{ id: "todos" as const, label: "Todos" }, ...ESTAGIOS].map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => setFiltro(e.id)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-[13px] font-bold transition",
                filtro === e.id ? "bg-primary text-primary-text" : "vidro-card text-escuro",
              )}
            >
              {e.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-[22px]" />
      ) : linhas.length === 0 ? (
        <div className={cn(CARTAO, "px-5 py-10 text-center text-[14px] text-neutro-muted")}>
          {clientes.length === 0 ? "Nenhum cliente ainda. Toque em + Cliente." : "Ninguém com esse filtro."}
        </div>
      ) : (
        <div className={cn(CARTAO, "overflow-hidden")}>
          {/* Cabeçalho de tabela só no computador. */}
          <div className="hidden grid-cols-[1.6fr_130px_80px_1.6fr_20px] gap-4 border-b border-neutro-border px-5 py-2.5 md:grid">
            <span className={ROTULO}>Cliente</span>
            <span className={ROTULO}>Estágio</span>
            <span className={ROTULO}>Abertas</span>
            <span className={ROTULO}>Próxima tarefa</span>
            <span />
          </div>
          <ul>
            {linhas.map(({ cliente: c, abertas, proxima }) => {
              const quando = proxima ? quandoCurto(proxima) : null;
              return (
                <li key={c.id} className="border-b border-neutro-border last:border-b-0">
                  <Link
                    href={`/carteira/${c.id}`}
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-primary/[0.04] md:grid md:grid-cols-[1.6fr_130px_80px_1.6fr_20px] md:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Iniciais nome={c.nome} />
                      <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-escuro">{c.nome}</p>
                      <p className="truncate text-[12px] text-neutro-muted md:hidden">
                        {proxima
                          ? `${proxima.titulo}${quando ? ` · ${quando}` : ""}`
                          : c.contato_nome ?? "sem tarefa"}
                      </p>
                      {c.contato_nome && (
                        <p className="hidden truncate text-[12px] text-neutro-muted md:block">
                          {c.contato_nome}
                        </p>
                      )}
                      </div>
                    </div>
                    <span className="hidden md:block">
                      <SeloEstagio status={c.status} />
                    </span>
                    <span className="text-[14px] tabular-nums text-escuro max-md:hidden">
                      {abertas || "—"}
                    </span>
                    <span className="hidden min-w-0 md:block">
                      {proxima ? (
                        <>
                          <span className="block truncate text-[14px] text-escuro">{proxima.titulo}</span>
                          {quando && (
                            <span className="flex items-center gap-1 text-[12px] text-neutro-muted">
                              {proxima.lembrar_em && <Bell className="size-3" />}
                              {quando}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[13px] text-neutro-muted">—</span>
                      )}
                    </span>
                    {abertas > 0 && (
                      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[12px] font-bold tabular-nums text-primary-text md:hidden">
                        {abertas}
                      </span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-neutro-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
