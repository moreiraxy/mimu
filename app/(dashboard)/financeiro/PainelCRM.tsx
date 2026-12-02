"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Filter, Plus, Repeat, Target, Trash2, Wallet } from "lucide-react";
import { useTransacoes } from "@/hooks/useTransacoes";
import { useCarteira } from "@/hooks/useCarteira";
import { useNegociacoes } from "@/hooks/useNegociacoes";
import { useToast } from "@/hooks/useToast";
import { Valor } from "@/components/Valor";
import { Skeleton } from "@/components/ui/Skeleton";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import {
  ABERTA,
  ETAPAS,
  nomeDoMes,
  previsao,
  resumo,
  type EtapaNegociacao,
  type LancamentoSimples,
} from "@/lib/financas-crm";
import { CAMPO, CARTAO, ROTULO, Widget } from "@/components/carteira/pecas";
import { cn } from "@/lib/utils";

/**
 * O FINANCEIRO DE QUEM TEM O POSTO — painel de CRM em planilha (28/11/2026).
 *
 * "o financeiro tem que ter mais cara de dashboard CRM planilhas do que isso
 * (...) quero ganhos previstos, negociações e etapas, e tudo certinho."
 *
 * Quatro números de relance, a previsão dos próximos seis meses em tabela
 * (recorrente + a receber + funil ponderado), o funil por etapa e os
 * lançamentos em planilha. A conta de salão continua com a tela antiga.
 */

const COR_ETAPA: Record<EtapaNegociacao, string> = {
  prospeccao: "bg-[#C4B5FD]",
  proposta: "bg-[#A78BFA]",
  negociacao: "bg-[#C026D3]",
  ganho: "bg-[#6C47FF]",
  perdido: "bg-neutro-muted",
};

type FiltroLanc = "todos" | "entrada" | "saida" | "pendente";

export function PainelCRM() {
  const { transacoes, loading } = useTransacoes();
  const { clientes } = useCarteira();
  const neg = useNegociacoes();
  const { showToast } = useToast();
  const hoje = dataDeHojeNoBrasil();
  const [novaAberta, setNovaAberta] = useState(false);
  const [filtro, setFiltro] = useState<FiltroLanc>("todos");

  const lancamentos = transacoes as unknown as (LancamentoSimples & {
    id: string;
    descricao: string | null;
    categoria: string | null;
  })[];

  const r = useMemo(
    () => resumo(hoje, clientes, lancamentos, neg.negociacoes),
    [hoje, clientes, lancamentos, neg.negociacoes],
  );
  const linhas = useMemo(
    () => previsao(hoje, 6, clientes, lancamentos, neg.negociacoes),
    [hoje, clientes, lancamentos, neg.negociacoes],
  );
  const maior = Math.max(1, ...linhas.map((l) => l.total));
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]));

  const lancFiltrados = lancamentos
    .filter((l) =>
      filtro === "todos"
        ? true
        : filtro === "pendente"
          ? l.status_pagamento === "pendente"
          : l.tipo === filtro,
    )
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 60);

  return (
    <div className="flex flex-col gap-6 lg:mx-auto lg:max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[16px] text-primary-forte">{nomeDoMes(hoje.slice(0, 7))}</p>
          <h1 className="mt-1 text-[38px] font-normal leading-tight tracking-[-0.035em] text-escuro">
            Financeiro
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/financeiro/nova-entrada"
            className="flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-bold text-primary-text shadow-[0_6px_20px_-8px_rgb(var(--primary)/0.8)]"
          >
            <ArrowDownRight className="size-4" /> Entrou
          </Link>
          <Link
            href="/financeiro/nova-saida"
            className="vidro-card flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-bold text-escuro"
          >
            <ArrowUpRight className="size-4" /> Saiu
          </Link>
        </div>
      </header>

      {/* ------------------------------------------------ os quatro números */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Widget destaque icone={Wallet} rotulo="Recebido no mês" valor={moeda(r.recebidoNoMes)} detalhe={`saiu ${moeda(r.gastoNoMes)}`} />
        <Widget tom="laranja" icone={ArrowDownRight} rotulo="A receber" valor={moeda(r.aReceber)} detalhe="lançado e pendente" />
        <Widget tom="roxo" icone={Repeat} rotulo="Recorrente" valor={moeda(r.recorrente)} detalhe="por mês, clientes ativos" grafico={linhas.map((l) => l.recorrente)} />
        <Widget tom="rosa" icone={Target} rotulo="Funil" valor={moeda(r.funilPonderado)} detalhe={`pela chance · ${moeda(r.funilTotal)} no total`} grafico={linhas.map((l) => l.funil)} />
      </div>

      {/* ------------------------------------------------ ganhos previstos */}
      <section>
        <p className={cn(ROTULO, "mb-2 px-1")}>Ganhos previstos · 6 meses</p>
        <div className={cn(CARTAO, "overflow-x-auto")}>
          <table className="w-full min-w-[560px] text-[14px]">
            <thead>
              <tr className="border-b border-neutro-border text-left">
                {["Mês", "Recorrente", "A receber", "Funil", "Total"].map((h, i) => (
                  <th key={h} className={cn(ROTULO, "px-4 py-3", i > 0 && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={l.mes} className={cn("border-b border-neutro-border last:border-b-0", i === 0 && "bg-primary/[0.05]")}>
                  <td className="px-4 py-3 font-bold text-escuro">
                    {nomeDoMes(l.mes)}
                    <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-escuro/[0.06]">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#A78BFA] to-[#6C47FF]" style={{ width: `${(l.total / maior) * 100}%` }} />
                    </div>
                  </td>
                  <Celula v={l.recorrente} />
                  <Celula v={l.aReceber} />
                  <Celula v={l.funil} />
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-escuro">
                    <Valor valor={l.total} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 px-1 text-[12px] text-neutro-muted">
          Funil = valor × chance de cada negociação no mês previsto. Mensalidade em negociação conta a partir dele.
        </p>
      </section>

      {/* ------------------------------------------------ negociações */}
      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <p className={ROTULO}>Negociações por etapa</p>
          <button
            type="button"
            onClick={() => setNovaAberta((v) => !v)}
            className="flex h-9 items-center gap-1 rounded-full bg-primary px-3.5 text-[13px] font-bold text-primary-text"
          >
            <Plus className="size-4" /> Negociação
          </button>
        </div>

        {novaAberta && (
          <NovaNegociacaoForm
            clientes={clientes}
            onCriar={async (n) => {
              const ok = await neg.criar(n);
              showToast(ok ? "Negociação criada." : "Não consegui criar.");
              if (ok) setNovaAberta(false);
            }}
          />
        )}

        {neg.error ? (
          <p className={cn(CARTAO, "p-5 text-sm text-escuro")}>{neg.error}</p>
        ) : neg.loading ? (
          <Skeleton className="h-48 w-full rounded-[24px]" />
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
            {ETAPAS.map((etapa) => {
              const daEtapa = neg.negociacoes.filter((n) => n.etapa === etapa.id);
              const soma = daEtapa.reduce((s, n) => s + Number(n.valor), 0);
              return (
                <div key={etapa.id} className={cn(CARTAO, "w-[250px] shrink-0 snap-start p-3 lg:w-auto")}>
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <span className={cn("size-2.5 rounded-full", COR_ETAPA[etapa.id])} />
                    <span className="text-[13px] font-bold text-escuro">{etapa.label}</span>
                    <span className="ml-auto text-[12px] tabular-nums text-neutro-muted">{daEtapa.length}</span>
                  </div>
                  <p className="mb-2 px-1 text-[15px] font-bold tabular-nums text-escuro">
                    <Valor valor={soma} />
                  </p>
                  <ul className="flex flex-col gap-2">
                    {daEtapa.map((n) => (
                      <li key={n.id} className="rounded-[14px] bg-superficie/70 p-3 shadow-[0_1px_0_rgba(0,0,0,0.03)]">
                        <p className="text-[14px] font-bold leading-snug text-escuro">{n.titulo}</p>
                        {n.cliente_id && nomes.get(n.cliente_id) && (
                          <p className="text-[12px] text-neutro-muted">{nomes.get(n.cliente_id)}</p>
                        )}
                        <p className="mt-1 text-[14px] tabular-nums text-escuro">
                          <Valor valor={Number(n.valor)} />
                          {n.recorrente && <span className="text-[12px] text-neutro-muted"> /mês</span>}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-neutro-muted">
                          {ABERTA(n.etapa) && <span className="rounded-full bg-primary-light px-1.5 py-0.5 font-bold text-primary-forte">{n.probabilidade}%</span>}
                          {n.previsao && <span>{nomeDoMes(n.previsao.slice(0, 7))}</span>}
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          <select
                            value={n.etapa}
                            onChange={async (e) => {
                              const ok = await neg.mover(n.id, e.target.value as EtapaNegociacao);
                              if (!ok) showToast("Não consegui mover.");
                            }}
                            className={cn(CAMPO, "h-8 flex-1 py-0 text-[13px]")}
                            aria-label="Etapa"
                          >
                            {ETAPAS.map((x) => (
                              <option key={x.id} value={x.id}>{x.label}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label="Apagar"
                            onClick={async () => {
                              if (!(await neg.apagar(n.id))) showToast("Não consegui apagar.");
                            }}
                            className="flex size-8 items-center justify-center rounded-full text-neutro-muted hover:bg-escuro/[0.06]"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ------------------------------------------------ lançamentos */}
      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <p className={cn(ROTULO, "flex items-center gap-1.5")}>
            <Filter className="size-3.5" /> Lançamentos
          </p>
          <div className="flex gap-1.5">
            {([
              ["todos", "Todos"],
              ["entrada", "Entradas"],
              ["saida", "Saídas"],
              ["pendente", "A receber/pagar"],
            ] as [FiltroLanc, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFiltro(id)}
                className={cn(
                  "h-8 rounded-full px-3 text-[12px] font-bold",
                  filtro === id ? "bg-primary text-primary-text" : "vidro-card text-escuro",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-48 w-full rounded-[24px]" />
        ) : (
          <div className={cn(CARTAO, "overflow-x-auto")}>
            <table className="w-full min-w-[620px] text-[14px]">
              <thead>
                <tr className="border-b border-neutro-border text-left">
                  {["Data", "Descrição", "Categoria", "Status", "Valor"].map((h, i) => (
                    <th key={h} className={cn(ROTULO, "px-4 py-3", i === 4 && "text-right")}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lancFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-neutro-muted">
                      Nenhum lançamento.
                    </td>
                  </tr>
                ) : (
                  lancFiltrados.map((l) => (
                    <tr key={l.id} className="border-b border-neutro-border transition last:border-b-0 hover:bg-primary/[0.04]">
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-neutro-muted">
                        <Link href={`/financeiro/${l.id}`} className="block">
                          {l.data.slice(8, 10)}/{l.data.slice(5, 7)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-escuro">
                        <Link href={`/financeiro/${l.id}`} className="block truncate">
                          {l.descricao || (l.tipo === "entrada" ? "Entrada" : "Saída")}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-neutro-muted">{l.categoria ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold",
                            l.status_pagamento === "pago"
                              ? "bg-primary-light text-primary-forte"
                              : "bg-ambar-light text-ambar-texto",
                          )}
                        >
                          {l.status_pagamento === "pago" ? "Pago" : "Pendente"}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums",
                          l.tipo === "entrada" ? "text-primary-forte" : "text-escuro",
                        )}
                      >
                        {l.tipo === "entrada" ? "+ " : "− "}
                        <Valor valor={Number(l.valor)} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Celula({ v }: { v: number }) {
  return (
    <td className="px-4 py-3 text-right tabular-nums text-escuro">
      {v ? <Valor valor={v} /> : <span className="text-neutro-muted">—</span>}
    </td>
  );
}

const moeda = (v: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: v >= 10000 ? 0 : 2,
  }).format(v);

function NovaNegociacaoForm({
  clientes,
  onCriar,
}: {
  clientes: { id: string; nome: string }[];
  onCriar: (n: {
    titulo: string;
    valor: number;
    recorrente: boolean;
    etapa: EtapaNegociacao;
    clienteId: string | null;
    previsao: string | null;
  }) => Promise<void>;
}) {
  const [titulo, setTitulo] = useState("");
  const [valor, setValor] = useState("");
  const [recorrente, setRecorrente] = useState(true);
  const [etapa, setEtapa] = useState<EtapaNegociacao>("proposta");
  const [clienteId, setClienteId] = useState("");
  const [mes, setMes] = useState(dataDeHojeNoBrasil().slice(0, 7));

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const v = Number(valor.replace(/\./g, "").replace(",", "."));
        if (!titulo.trim() || Number.isNaN(v)) return;
        await onCriar({
          titulo: titulo.trim(),
          valor: v,
          recorrente,
          etapa,
          clienteId: clienteId || null,
          previsao: mes ? `${mes}-01` : null,
        });
      }}
      className={cn(CARTAO, "mb-3 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3")}
    >
      <input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="O que está negociando (ex.: CRM Bracon)" className={cn(CAMPO, "sm:col-span-2 lg:col-span-3")} />
      <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="Valor (R$)" className={CAMPO} />
      <div className="flex rounded-[12px] bg-escuro/[0.05] p-1">
        {[
          [true, "Mensal"],
          [false, "Único"],
        ].map(([v, l]) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => setRecorrente(v as boolean)}
            className={cn("h-9 flex-1 rounded-[10px] text-[13px] font-bold", recorrente === v ? "bg-primary text-primary-text" : "text-escuro")}
          >
            {l as string}
          </button>
        ))}
      </div>
      <select value={etapa} onChange={(e) => setEtapa(e.target.value as EtapaNegociacao)} className={CAMPO} aria-label="Etapa">
        {ETAPAS.filter((x) => x.id !== "perdido").map((x) => (
          <option key={x.id} value={x.id}>{x.label} · {x.chance}%</option>
        ))}
      </select>
      <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={CAMPO} aria-label="Cliente">
        <option value="">Sem cliente</option>
        {clientes.map((c) => (
          <option key={c.id} value={c.id}>{c.nome}</option>
        ))}
      </select>
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-[13px] text-neutro-muted">Fecha em</span>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className={CAMPO} />
      </label>
      <button type="submit" className="h-11 rounded-[12px] bg-primary text-[14px] font-bold text-primary-text">
        Criar
      </button>
    </form>
  );
}
