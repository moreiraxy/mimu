import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  agruparTarefas,
  grupoDaTarefa,
  instanteNoBrasil,
  partesNoBrasil,
  quandoCurto,
  type Tarefa,
} from "@/lib/carteira";

/*
 * A carteira de clientes (28/11/2026): "cliente X, o que eu preciso fazer com
 * esse cliente?" e "eu preciso que a Mimu lembre para mim".
 */

// 10h30 de sexta, 28/11/2026, em Brasília.
const AGORA = new Date("2026-11-28T13:30:00Z");

function tarefa(parcial: Partial<Tarefa>): Tarefa {
  return {
    id: "1",
    empresa_id: "e",
    titulo: "t",
    detalhe: null,
    frente: "produto",
    tipo: "tarefa",
    com_quem: null,
    prazo: null,
    urgente: false,
    status: "aberta",
    concluida_em: null,
    cliente_id: null,
    lembrar_em: null,
    lembrete_enviado_em: null,
    avisos_enviados: [],
    avisar_antes: false,
    origem: null,
    origem_id: null,
    criada_em: "2026-11-27T12:00:00Z",
    atualizada_em: "2026-11-27T12:00:00Z",
    ...parcial,
  };
}

describe("a hora digitada é a hora de Brasília", () => {
  it("15:00 daqui é 18:00 em UTC", () => {
    expect(instanteNoBrasil("2026-11-28", "15:00")).toBe("2026-11-28T18:00:00.000Z");
  });

  it("e volta igual", () => {
    expect(partesNoBrasil("2026-11-28T18:00:00.000Z")).toEqual({
      data: "2026-11-28",
      hora: "15:00",
    });
  });

  it("22:00 daqui continua sendo hoje, mesmo já sendo amanhã em UTC", () => {
    expect(partesNoBrasil(instanteNoBrasil("2026-11-28", "22:00")).data).toBe("2026-11-28");
  });
});

describe("em que gaveta a tarefa cai", () => {
  it("hoje com hora que ainda vem: hoje", () => {
    expect(grupoDaTarefa(tarefa({ lembrar_em: instanteNoBrasil("2026-11-28", "15:00") }), AGORA)).toBe("hoje");
  });

  it("hoje com hora que já passou: atrasada", () => {
    expect(grupoDaTarefa(tarefa({ lembrar_em: instanteNoBrasil("2026-11-28", "09:00") }), AGORA)).toBe("atrasadas");
  });

  it("hoje sem hora: hoje, porque o dia não acabou", () => {
    expect(grupoDaTarefa(tarefa({ prazo: "2026-11-28" }), AGORA)).toBe("hoje");
  });

  it("ontem: atrasada; amanhã: amanhã; sem nada: sem data", () => {
    expect(grupoDaTarefa(tarefa({ prazo: "2026-11-27" }), AGORA)).toBe("atrasadas");
    expect(grupoDaTarefa(tarefa({ prazo: "2026-11-29" }), AGORA)).toBe("amanha");
    expect(grupoDaTarefa(tarefa({ prazo: "2026-12-04" }), AGORA)).toBe("depois");
    expect(grupoDaTarefa(tarefa({}), AGORA)).toBe("sem_data");
  });

  it("as gavetas saem na ordem do relógio, e a vazia some", () => {
    const grupos = agruparTarefas(
      [
        tarefa({ id: "a", prazo: "2026-11-29" }),
        tarefa({ id: "b", prazo: "2026-11-20" }),
        tarefa({ id: "c" }),
      ],
      AGORA,
    ).map((g) => g.grupo);
    expect(grupos).toEqual(["atrasadas", "amanha", "sem_data"]);
  });

  it("o quando curto", () => {
    expect(quandoCurto(tarefa({ lembrar_em: instanteNoBrasil("2026-11-28", "15:00") }), AGORA)).toBe("hoje 15:00");
    expect(quandoCurto(tarefa({ prazo: "2026-11-29" }), AGORA)).toBe("amanhã");
  });
});

describe("o lembrete toca no celular", () => {
  const MIGRATION = readFileSync(
    join(process.cwd(), "supabase/migrations/20261128120000_carteira_de_clientes.sql"),
    "utf8",
  );
  const ROTA = readFileSync(join(process.cwd(), "app/api/cron/lembretes/route.ts"), "utf8");

  it("roda a cada minuto, e os seis horários de SDR saem", () => {
    expect(MIGRATION).toContain("'mimu-lembretes',\n  '* * * * *'");
    for (const nome of ["mimu-posto-0935", "mimu-posto-1750"]) {
      expect(MIGRATION).toContain(`'${nome}'`);
    }
    expect(MIGRATION).toContain("perform cron.unschedule(nome)");
  });

  it("só avisa quem conseguiu marcar o envio: não repete", () => {
    expect(ROTA).toContain('.is("lembrete_enviado_em", null)');
    expect(ROTA).toContain(".update({ lembrete_enviado_em: agoraISO })");
  });

  it("passa pelo middleware sem login, e exige o segredo", () => {
    expect(readFileSync(join(process.cwd(), "lib/supabase/middleware.ts"), "utf8")).toContain(
      '"/api/cron/lembretes"',
    );
    expect(ROTA).toContain("obter_segredo_cron");
  });
});
