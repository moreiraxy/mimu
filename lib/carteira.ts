/**
 * A carteira de clientes: o que é cada estágio e como a lista de "o que
 * fazer" se organiza.
 *
 * Pedido dela (28/11/2026): "cliente X, o que eu preciso fazer com esse
 * cliente?". A tela responde isso de dois lados: pelo cliente (a ficha dele) e
 * pelo relógio (o Início, com o que vence hoje).
 *
 * Funções puras, sem banco, para poder testar sem rede.
 */
import { dataDeHojeNoBrasil } from "@/lib/datas";
import type { Database, StatusCarteira } from "@/types/database";

export type ClienteDaCarteira =
  Database["public"]["Tables"]["carteira_clientes"]["Row"];
export type Tarefa = Database["public"]["Tables"]["posto_pendencias"]["Row"];

export const ESTAGIOS: { id: StatusCarteira; label: string }[] = [
  { id: "negociacao", label: "Negociação" },
  { id: "implantacao", label: "Implantação" },
  { id: "ativo", label: "Ativo" },
  { id: "pausado", label: "Pausado" },
  { id: "encerrado", label: "Encerrado" },
];

export function rotuloDoEstagio(status: StatusCarteira): string {
  return ESTAGIOS.find((e) => e.id === status)?.label ?? status;
}

/**
 * Data e hora digitadas no Brasil viram instante.
 *
 * O Brasil não tem horário de verão desde 2019, então Brasília é sempre
 * -03:00. Sem o sufixo, o navegador leria a hora no fuso do aparelho, e o
 * servidor (em UTC) leria três horas adiantado.
 */
export function instanteNoBrasil(data: string, hora: string): string {
  return new Date(`${data}T${hora}:00-03:00`).toISOString();
}

/** O contrário: um instante como "AAAA-MM-DD" e "HH:MM" de Brasília. */
export function partesNoBrasil(instante: string): { data: string; hora: string } {
  const d = new Date(instante);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return { data: dataDeHojeNoBrasil(d), hora };
}

/** O dia que manda numa tarefa: o do lembrete, senão o prazo. */
export function diaDaTarefa(t: Pick<Tarefa, "lembrar_em" | "prazo">): string | null {
  if (t.lembrar_em) return partesNoBrasil(t.lembrar_em).data;
  return t.prazo;
}

export type Grupo = "atrasadas" | "hoje" | "amanha" | "depois" | "sem_data";

export const ROTULO_DO_GRUPO: Record<Grupo, string> = {
  atrasadas: "Atrasadas",
  hoje: "Hoje",
  amanha: "Amanhã",
  depois: "Próximos dias",
  sem_data: "Sem data",
};

function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

/**
 * Em que gaveta a tarefa cai. Uma tarefa de HOJE com hora que já passou é
 * atrasada; uma de hoje sem hora não, porque o dia ainda não acabou.
 */
export function grupoDaTarefa(
  t: Pick<Tarefa, "lembrar_em" | "prazo">,
  agora: Date = new Date(),
): Grupo {
  const hoje = dataDeHojeNoBrasil(agora);
  const dia = diaDaTarefa(t);
  if (!dia) return "sem_data";
  if (dia < hoje) return "atrasadas";
  if (dia === hoje) {
    if (t.lembrar_em && new Date(t.lembrar_em) < agora) return "atrasadas";
    return "hoje";
  }
  if (dia === somarDias(hoje, 1)) return "amanha";
  return "depois";
}

/** Ordem dentro da gaveta: o que tem hora mais cedo primeiro. */
export function ordenarTarefas<T extends Pick<Tarefa, "lembrar_em" | "prazo" | "criada_em">>(
  lista: T[],
): T[] {
  const chave = (t: T) =>
    t.lembrar_em ?? (t.prazo ? `${t.prazo}T23:59:59` : "9999");
  return [...lista].sort((a, b) =>
    chave(a) === chave(b)
      ? a.criada_em.localeCompare(b.criada_em)
      : chave(a).localeCompare(chave(b)),
  );
}

export function agruparTarefas<T extends Tarefa>(
  lista: T[],
  agora: Date = new Date(),
): { grupo: Grupo; tarefas: T[] }[] {
  const ordem: Grupo[] = ["atrasadas", "hoje", "amanha", "depois", "sem_data"];
  const ordenadas = ordenarTarefas(lista);
  return ordem
    .map((grupo) => ({
      grupo,
      tarefas: ordenadas.filter((t) => grupoDaTarefa(t, agora) === grupo),
    }))
    .filter((g) => g.tarefas.length > 0);
}

/** "hoje 15:00", "amanhã", "qui 04/12 09:30" — o quando, curto. */
export function quandoCurto(
  t: Pick<Tarefa, "lembrar_em" | "prazo">,
  agora: Date = new Date(),
): string | null {
  const dia = diaDaTarefa(t);
  if (!dia) return null;
  const hora = t.lembrar_em ? partesNoBrasil(t.lembrar_em).hora : null;
  const hoje = dataDeHojeNoBrasil(agora);
  let nomeDoDia: string;
  if (dia === hoje) nomeDoDia = "hoje";
  else if (dia === somarDias(hoje, 1)) nomeDoDia = "amanhã";
  else if (dia === somarDias(hoje, -1)) nomeDoDia = "ontem";
  else {
    const d = new Date(`${dia}T12:00:00Z`);
    const semana = new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      timeZone: "UTC",
    })
      .format(d)
      .replace(".", "");
    nomeDoDia = `${semana} ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  }
  return hora ? `${nomeDoDia} ${hora}` : nomeDoDia;
}
