/**
 * O Financeiro com cara de CRM: o que já entrou, o que vai entrar e o que está
 * no funil. Funções puras, testadas em testes/financas-crm.test.ts.
 *
 * "GANHO PREVISTO" de um mês = três fontes, separadas na tela para ela saber
 * o quanto de cada número é certo:
 *   - recorrente: a mensalidade dos clientes ativos e em implantação;
 *   - a receber:  entradas lançadas e ainda pendentes com vencimento no mês
 *                 (ou data, se não houver vencimento);
 *   - funil:      negociações abertas com previsão no mês, pesadas pela chance.
 *                 Mensalidade em negociação conta do mês previsto em diante.
 */
import type { Database, StatusCarteira } from "@/types/database";

export type Negociacao = Database["public"]["Tables"]["negociacoes"]["Row"];
export type EtapaNegociacao = Negociacao["etapa"];

export const ETAPAS: { id: EtapaNegociacao; label: string; chance: number }[] = [
  { id: "prospeccao", label: "Prospecção", chance: 10 },
  { id: "proposta", label: "Proposta", chance: 30 },
  { id: "negociacao", label: "Negociação", chance: 60 },
  { id: "ganho", label: "Ganho", chance: 100 },
  { id: "perdido", label: "Perdido", chance: 0 },
];

export const ABERTA = (e: EtapaNegociacao) => e !== "ganho" && e !== "perdido";

export interface LancamentoSimples {
  tipo: "entrada" | "saida";
  valor: number;
  data: string;
  data_vencimento: string | null;
  status_pagamento: "pendente" | "pago";
}

export interface ClienteSimples {
  status: StatusCarteira;
  valor_mensal: number | null;
}

/** "AAAA-MM" de uma data "AAAA-MM-DD". */
const mesDe = (d: string) => d.slice(0, 7);

/** Os próximos `n` meses a partir do mês de `hoje`, em "AAAA-MM". */
export function proximosMeses(hoje: string, n: number): string[] {
  const [a, m] = hoje.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a!, m! - 1 + i, 1));
    return d.toISOString().slice(0, 7);
  });
}

export function recorrenteMensal(clientes: ClienteSimples[]): number {
  return clientes
    .filter((c) => c.status === "ativo" || c.status === "implantacao")
    .reduce((s, c) => s + Number(c.valor_mensal ?? 0), 0);
}

export const ponderado = (n: Pick<Negociacao, "valor" | "probabilidade">) =>
  (Number(n.valor) * n.probabilidade) / 100;

export interface LinhaPrevisao {
  mes: string;
  recorrente: number;
  aReceber: number;
  funil: number;
  total: number;
}

export function previsao(
  hoje: string,
  meses: number,
  clientes: ClienteSimples[],
  lancamentos: LancamentoSimples[],
  negociacoes: Negociacao[],
): LinhaPrevisao[] {
  const rec = recorrenteMensal(clientes);
  const abertas = negociacoes.filter((n) => ABERTA(n.etapa));
  const mesAtual = mesDe(hoje);

  return proximosMeses(hoje, meses).map((mes) => {
    const aReceber = lancamentos
      .filter(
        (l) =>
          l.tipo === "entrada" &&
          l.status_pagamento === "pendente" &&
          // pendência vencida conta no mês atual: ainda é dinheiro a entrar
          (mesDe(l.data_vencimento ?? l.data) === mes ||
            (mes === mesAtual && mesDe(l.data_vencimento ?? l.data) < mesAtual)),
      )
      .reduce((s, l) => s + Number(l.valor), 0);

    const funil = abertas
      .filter((n) => {
        const previsto = n.previsao ? mesDe(n.previsao) : mesAtual;
        const inicio = previsto < mesAtual ? mesAtual : previsto;
        return n.recorrente ? inicio <= mes : inicio === mes;
      })
      .reduce((s, n) => s + ponderado(n), 0);

    return { mes, recorrente: rec, aReceber, funil, total: rec + aReceber + funil };
  });
}

export interface Resumo {
  recebidoNoMes: number;
  gastoNoMes: number;
  aReceber: number;
  recorrente: number;
  funilPonderado: number;
  funilTotal: number;
  ganhoNoMes: number;
}

export function resumo(
  hoje: string,
  clientes: ClienteSimples[],
  lancamentos: LancamentoSimples[],
  negociacoes: Negociacao[],
): Resumo {
  const mes = mesDe(hoje);
  const doMes = (l: LancamentoSimples) => mesDe(l.data) === mes && l.status_pagamento === "pago";
  const abertas = negociacoes.filter((n) => ABERTA(n.etapa));
  return {
    recebidoNoMes: lancamentos.filter((l) => l.tipo === "entrada" && doMes(l)).reduce((s, l) => s + Number(l.valor), 0),
    gastoNoMes: lancamentos.filter((l) => l.tipo === "saida" && doMes(l)).reduce((s, l) => s + Number(l.valor), 0),
    aReceber: lancamentos
      .filter((l) => l.tipo === "entrada" && l.status_pagamento === "pendente")
      .reduce((s, l) => s + Number(l.valor), 0),
    recorrente: recorrenteMensal(clientes),
    funilPonderado: abertas.reduce((s, n) => s + ponderado(n), 0),
    funilTotal: abertas.reduce((s, n) => s + Number(n.valor), 0),
    ganhoNoMes: negociacoes
      .filter((n) => n.etapa === "ganho" && n.fechada_em && n.fechada_em.slice(0, 7) === mes)
      .reduce((s, n) => s + Number(n.valor), 0),
  };
}

const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const nomeDoMes = (mes: string) =>
  `${NOMES_MES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`;
