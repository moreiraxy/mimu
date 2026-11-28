import { describe, expect, it } from "vitest";
import { previsao, proximosMeses, resumo, type Negociacao } from "@/lib/financas-crm";

/* O Financeiro com cara de CRM (28/11/2026): "ganhos previstos, negociações e etapas". */

const HOJE = "2026-11-28";

const neg = (p: Partial<Negociacao>): Negociacao => ({
  id: "n", empresa_id: "e", cliente_id: null, titulo: "t", valor: 1000, recorrente: false,
  etapa: "proposta", probabilidade: 50, previsao: "2026-12-01", notas: null, fechada_em: null,
  criado_em: "", atualizado_em: "", ...p,
});

describe("ganhos previstos", () => {
  it("seis meses a partir deste, virando o ano", () => {
    expect(proximosMeses(HOJE, 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("recorrente só de ativo e implantação, todo mês", () => {
    const l = previsao(HOJE, 2, [
      { status: "ativo", valor_mensal: 2000 },
      { status: "implantacao", valor_mensal: 500 },
      { status: "negociacao", valor_mensal: 9999 },
    ], [], []);
    expect(l.map((x) => x.recorrente)).toEqual([2500, 2500]);
  });

  it("a receber vencido entra no mês atual; o futuro no mês do vencimento", () => {
    const l = previsao(HOJE, 2, [], [
      { tipo: "entrada", valor: 100, data: "2026-10-01", data_vencimento: "2026-10-10", status_pagamento: "pendente" },
      { tipo: "entrada", valor: 300, data: "2026-11-01", data_vencimento: "2026-12-05", status_pagamento: "pendente" },
      { tipo: "entrada", valor: 999, data: "2026-11-01", data_vencimento: null, status_pagamento: "pago" },
    ], []);
    expect(l.map((x) => x.aReceber)).toEqual([100, 300]);
  });

  it("negociação única conta no mês previsto, pela chance; mensal conta dali em diante", () => {
    const l = previsao(HOJE, 3, [], [], [
      neg({ valor: 1000, probabilidade: 50 }),
      neg({ id: "m", valor: 200, probabilidade: 50, recorrente: true }),
    ]);
    expect(l.map((x) => x.funil)).toEqual([0, 600, 100]);
  });

  it("ganha e perdida saem do funil", () => {
    const l = previsao(HOJE, 2, [], [], [neg({ etapa: "ganho" }), neg({ etapa: "perdido" })]);
    expect(l.every((x) => x.funil === 0)).toBe(true);
  });
});

describe("os quatro números", () => {
  it("recebido no mês conta só o pago deste mês", () => {
    const r = resumo(HOJE, [], [
      { tipo: "entrada", valor: 500, data: "2026-11-03", data_vencimento: null, status_pagamento: "pago" },
      { tipo: "entrada", valor: 700, data: "2026-10-03", data_vencimento: null, status_pagamento: "pago" },
      { tipo: "saida", valor: 50, data: "2026-11-04", data_vencimento: null, status_pagamento: "pago" },
    ], []);
    expect(r).toMatchObject({ recebidoNoMes: 500, gastoNoMes: 50 });
  });
});
