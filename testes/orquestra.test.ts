import { describe, expect, it } from "vitest";
import { paraDesejados, planejar, type LinhaNaMimu } from "@/lib/orquestra";

/*
 * O Orquestra manda a agenda; a Mimu decide o que muda. Pedido de 28/11/2026:
 * "quando eu registrar lá subir no meu celular".
 */

const item = (p: Partial<{ id: string; title: string; date: string; time: string; done: boolean }> = {}) => ({
  id: "a",
  title: "Reunião Estimóvel",
  date: "2026-12-01",
  time: "15:00",
  ...p,
});

const linha = (p: Partial<LinhaNaMimu> = {}): LinhaNaMimu => ({
  id: "m1",
  origem_id: "item:a",
  titulo: "Reunião Estimóvel",
  detalhe: null,
  lembrar_em: "2026-12-01T18:00:00.000Z",
  prazo: "2026-12-01",
  status: "aberta",
  avisar_antes: true,
  ...p,
});

describe("o que vem do Orquestra", () => {
  it("compromisso vira lembrete na hora de Brasília; sem hora, às 8:00", () => {
    const [com, sem] = paraDesejados([item(), item({ id: "b", time: "" })], []);
    expect(com!.lembrar_em).toBe("2026-12-01T18:00:00.000Z");
    expect(sem!.lembrar_em).toBe("2026-12-01T11:00:00.000Z");
  });

  it("afazer sem data entra sem lembrete", () => {
    const [t] = paraDesejados([], [{ id: "t", title: "Comprar chip" }]);
    expect(t).toMatchObject({ origem_id: "todo:t", lembrar_em: null, prazo: null });
  });
});

describe("planejar", () => {
  const D = (p = {}) => paraDesejados([item(p)], []);

  it("novo entra; igual não mexe", () => {
    expect(planejar(D(), [])).toEqual([{ tipo: "inserir", linha: D()[0] }]);
    expect(planejar(D(), [linha()])).toEqual([]);
  });

  it("mudou a hora no Mac: atualiza e o lembrete volta a valer", () => {
    const [a] = planejar(D({ time: "16:00" }), [linha()]);
    expect(a).toMatchObject({ tipo: "atualizar", reabrirLembrete: true });
  });

  it("compromisso com hora avisa antes; sem hora, não", () => {
    const [com, sem] = paraDesejados([item(), item({ id: "b", time: "" })], []);
    expect(com!.avisar_antes).toBe(true);
    expect(sem!.avisar_antes).toBe(false);
  });

  it("ganhou hora no Mac: atualiza e passa a avisar antes", () => {
    const [a] = planejar(D(), [linha({ avisar_antes: false })]);
    expect(a).toMatchObject({ tipo: "atualizar", reabrirLembrete: true, mudancas: { avisar_antes: true } });
  });

  it("feito no Mac: feita na Mimu", () => {
    expect(planejar(D({ done: true }), [linha()])[0]).toMatchObject({ mudancas: { status: "feita" } });
  });

  it("apagado no Mac: descartada na Mimu", () => {
    expect(planejar([], [linha()])[0]).toMatchObject({ mudancas: { status: "descartada" } });
  });

  it("feito no celular: devolve ao Mac", () => {
    expect(planejar(D(), [linha({ status: "feita" })])).toEqual([{ tipo: "devolver", origem_id: "item:a" }]);
  });

  it("repetição que avançou no Mac reabre na Mimu, e não devolve de novo", () => {
    const [a] = planejar(D({ date: "2026-12-08" }), [linha({ status: "feita" })]);
    expect(a).toMatchObject({ tipo: "atualizar", mudancas: { status: "aberta", prazo: "2026-12-08" } });
  });

  it("os dois concordam que está feito: nada a fazer", () => {
    expect(planejar(D({ done: true }), [linha({ status: "feita" })])).toEqual([]);
  });
});

import { clienteDoTitulo } from "@/lib/orquestra";

describe("de qual cliente é", () => {
  const C = [
    { id: "b", nome: "Bracon" },
    { id: "e", nome: "Estimóvel" },
    { id: "v", nome: "Vitacon (equipe Fortis)" },
  ];
  it("acha pelo nome no título, sem ligar para acento, espaço ou maiúscula", () => {
    expect(clienteDoTitulo("Reunião com Alon, Zanetti e equipe Bracon", C)).toBe("b");
    expect(clienteDoTitulo("Reunião com a Esti Imóvel", C)).toBe("e");
    expect(clienteDoTitulo("Resolver duplicidade de leads - VITACON", C)).toBe("v");
  });
  it("sem cliente no título, fica sem", () => {
    expect(clienteDoTitulo("Comprar chip", C)).toBeNull();
  });
});
