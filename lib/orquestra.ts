/**
 * A conversa entre o Orquestra (no Mac dela) e a Mimu.
 *
 * O Orquestra manda a agenda inteira — compromissos com data e afazeres sem
 * data — e esta função decide, sem banco, o que muda na lista da Mimu. Pura
 * para poder ser testada: a regra de "quem venceu" entre o Mac e o celular é
 * a parte que dá errado em silêncio.
 *
 * AS REGRAS:
 *   - novo no Orquestra e não feito        → entra na Mimu;
 *   - mudou título, data ou hora           → atualiza (e o lembrete volta a valer);
 *   - feito no Orquestra                   → feita na Mimu;
 *   - apagado no Orquestra                 → descartada na Mimu;
 *   - FEITO (ou apagado) NO CELULAR e aberto no Mac → devolve ao Orquestra
 *     para ele marcar como feito.
 *     Exceção: compromisso que se repete. Lá, "feito" pula para a próxima data,
 *     então se a data mudou é a PRÓXIMA vez — reabre na Mimu com a data nova.
 *     Sem isso, cada sincronização empurraria a repetição mais uma vez.
 */
import { instanteNoBrasil } from "@/lib/carteira";

export interface ItemDoOrquestra {
  id: string;
  title: string;
  date: string;
  time?: string;
  notes?: string;
  done?: boolean;
}

export interface AfazerDoOrquestra {
  id: string;
  title: string;
  notes?: string;
  done?: boolean;
}

export interface LinhaNaMimu {
  id: string;
  origem_id: string;
  titulo: string;
  detalhe: string | null;
  lembrar_em: string | null;
  prazo: string | null;
  status: "aberta" | "feita" | "descartada";
  /** Compromisso com hora: avisa 1 h, 30 min e 5 min antes e na hora (30/11/2026). */
  avisar_antes: boolean;
}

export interface Desejado {
  origem_id: string;
  titulo: string;
  detalhe: string | null;
  lembrar_em: string | null;
  prazo: string | null;
  feito: boolean;
  avisar_antes: boolean;
}

export type Acao =
  | { tipo: "inserir"; linha: Desejado }
  | { tipo: "atualizar"; id: string; mudancas: Partial<LinhaNaMimu>; reabrirLembrete: boolean }
  | { tipo: "devolver"; origem_id: string };

const SEM_HORA = "08:00"; // o mesmo DEFAULT_TIME do Orquestra

export function paraDesejados(
  itens: ItemDoOrquestra[],
  afazeres: AfazerDoOrquestra[],
): Desejado[] {
  return [
    ...itens
      .filter((i) => i.id && i.title && /^\d{4}-\d{2}-\d{2}$/.test(i.date))
      .map((i) => ({
        origem_id: `item:${i.id}`,
        titulo: i.title.slice(0, 200),
        detalhe: i.notes?.trim() ? i.notes.slice(0, 1000) : null,
        lembrar_em: instanteNoBrasil(
          i.date,
          /^\d{2}:\d{2}$/.test(i.time ?? "") ? i.time! : SEM_HORA,
        ),
        prazo: i.date,
        feito: Boolean(i.done),
        avisar_antes: /^\d{2}:\d{2}$/.test(i.time ?? ""),
      })),
    ...afazeres
      .filter((t) => t.id && t.title)
      .map((t) => ({
        origem_id: `todo:${t.id}`,
        titulo: t.title.slice(0, 200),
        detalhe: t.notes?.trim() ? t.notes.slice(0, 1000) : null,
        lembrar_em: null,
        prazo: null,
        feito: Boolean(t.done),
        avisar_antes: false,
      })),
  ];
}

const mesmoInstante = (a: string | null, b: string | null) =>
  a === b || (a !== null && b !== null && new Date(a).getTime() === new Date(b).getTime());

export function planejar(desejados: Desejado[], existentes: LinhaNaMimu[]): Acao[] {
  const porOrigem = new Map(existentes.map((l) => [l.origem_id, l]));
  const vistos = new Set<string>();
  const acoes: Acao[] = [];

  for (const d of desejados) {
    vistos.add(d.origem_id);
    const atual = porOrigem.get(d.origem_id);

    if (!atual) {
      if (!d.feito) acoes.push({ tipo: "inserir", linha: d });
      continue;
    }

    const mudouQuando =
      !mesmoInstante(atual.lembrar_em, d.lembrar_em) ||
      atual.prazo !== d.prazo ||
      Boolean(atual.avisar_antes) !== d.avisar_antes;

    if (atual.status !== "aberta") {
      if (d.feito) continue; // os dois concordam
      // Concluída ou apagada no celular: o Mac acompanha.
      if (!mudouQuando) {
        acoes.push({ tipo: "devolver", origem_id: d.origem_id });
        continue;
      }
      // Repetição que avançou, ou algo reaberto no Mac: volta a valer.
      acoes.push({
        tipo: "atualizar",
        id: atual.id,
        mudancas: { status: "aberta", titulo: d.titulo, detalhe: d.detalhe, lembrar_em: d.lembrar_em, prazo: d.prazo, avisar_antes: d.avisar_antes },
        reabrirLembrete: true,
      });
      continue;
    }

    if (d.feito) {
      acoes.push({ tipo: "atualizar", id: atual.id, mudancas: { status: "feita" }, reabrirLembrete: false });
      continue;
    }

    if (mudouQuando || atual.titulo !== d.titulo || atual.detalhe !== d.detalhe) {
      acoes.push({
        tipo: "atualizar",
        id: atual.id,
        mudancas: { titulo: d.titulo, detalhe: d.detalhe, lembrar_em: d.lembrar_em, prazo: d.prazo, avisar_antes: d.avisar_antes },
        reabrirLembrete: mudouQuando,
      });
    }
  }

  for (const l of existentes) {
    if (!vistos.has(l.origem_id) && l.status === "aberta") {
      acoes.push({ tipo: "atualizar", id: l.id, mudancas: { status: "descartada" }, reabrirLembrete: false });
    }
  }

  return acoes;
}

/**
 * De qual cliente é esta tarefa, pelo título (28/11/2026).
 *
 * "Reunião com Alon, Zanetti e equipe Bracon" é da Bracon; "Reunião com a
 * Esti Imóvel" é da Estimóvel. Compara a primeira palavra do nome do cliente
 * com o título, os dois sem acento, sem espaço e com letra repetida colapsada
 * — é o que faz "Esti Imóvel" (estiimovel → estimovel) bater com
 * "Estimóvel". Palavra curta demais (até 3 letras) não conta: daria falso
 * positivo em qualquer frase.
 */
export function clienteDoTitulo(
  titulo: string,
  clientes: { id: string; nome: string }[],
): string | null {
  const chave = (x: string) =>
    x
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/(.)\1+/g, "$1");
  const t = chave(titulo);
  for (const c of clientes) {
    const primeira = chave(c.nome.split(/\s+/)[0] ?? "");
    if (primeira.length > 3 && t.includes(primeira)) return c.id;
  }
  return null;
}
