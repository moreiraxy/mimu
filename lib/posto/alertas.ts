import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, TipoAlerta } from "@/types/database";
import type { Empresa } from "@/types";
import { dataDeHojeNoBrasil, inicioDoDiaNoBrasil } from "@/lib/datas";

type Supabase = SupabaseClient<Database>;

/**
 * Os avisos do posto — o que ela esqueceria.
 *
 * Pergunta dela: "notificaçÕes?? elas estão programadas para irem de acordo
 * com os afazeres taferas agendas e lembretes??". Não estavam: os avisos que
 * existiam são de salão ("hoje você ainda não registrou venda", "estoque
 * baixo") e, numa conta sem salão, NENHUM deles dispara. O app pedia permissão
 * de notificação e nunca avisava nada.
 *
 * QUANDO ISTO RODA. Em dois momentos, os mesmos dos avisos antigos: quando ela
 * abre o app (hooks/useAlertasProativos) e na tarefa agendada das 17:00 de
 * Brasília (migration 20260815120000). Por isso "compromisso chegando" usa
 * uma janela de DUAS HORAS e não de 15 minutos: com o aplicativo fechado,
 * ninguém está medindo o relógio minuto a minuto, e um aviso de 15 minutos que
 * só nasce quando ela abre o app chegaria sempre tarde — ou, pior, chegaria
 * depois da reunião.
 *
 * UM AVISO POR TIPO, POR DIA. Isto é o que faltava e é o que ela sentiu:
 * "as notificações n estão funcionando, aaprecem quando elas querem". A
 * geração roda quando ela abre o app, a cada 30 minutos de app aberto, cada
 * vez que a aba volta ao foco e na tarefa agendada — e sem travessa o MESMO
 * aviso nascia de novo em cada uma dessas vezes. Parecia aleatório porque era:
 * o gatilho era o foco da aba, não o relógio do dia dela.
 *
 * O caminho do produto antigo já fazia isso (`jaAlertadoHoje` em
 * lib/alertas-proativos.ts) e eu não copiei a regra ao escrever este arquivo.
 *
 * `compromisso_perto` é a exceção: ele dedupe por COMPROMISSO, não por tipo —
 * duas reuniões no mesmo dia são dois avisos, e avisar de uma só porque a
 * outra já avisou seria perder a segunda.
 *
 * O QUE ESTE ARQUIVO NÃO FAZ: inventar número. Indicador sem anotação gera o
 * aviso "falta anotar", nunca um aviso sobre o valor — porque não há valor.
 */

export interface AlertaDoPosto {
  tipo: TipoAlerta;
  mensagem: string;
  metadata?: Record<string, unknown>;
}

/**
 * OS AVISOS DO POSTO, DEPOIS DE 28/11/2026.
 *
 * Os de SDR saíram: bloco atrasado, aprovação do Dyego, resumo das 17:45 e
 * indicador vazio. Palavras dela: "aquela parte de SDR, de cuidar de lead,
 * você pode tirar". E o "compromisso perto" virou o lembrete de 30 minutos
 * antes, que sai na hora certa (app/api/cron/lembretes).
 *
 * Fica um: tarefa com DIA e sem HORA, avisada uma vez por dia. A que tem hora
 * é avisada pelo lembrete, no minuto marcado.
 */
export async function checarAlertasDoPosto(
  supabase: Supabase,
  empresa: Empresa,
  agora: Date = new Date(),
): Promise<AlertaDoPosto[]> {
  const hoje = dataDeHojeNoBrasil(agora);
  const alertas: AlertaDoPosto[] = [];

  const [pendencias, jaHoje] = await Promise.all([
    supabase
      .from("posto_pendencias")
      .select("id, titulo, prazo, com_quem, lembrar_em")
      .eq("empresa_id", empresa.id)
      .eq("status", "aberta")
      .is("lembrar_em", null),
    supabase
      .from("alertas_mimu")
      .select("tipo")
      .eq("empresa_id", empresa.id)
      .eq("tipo", "prazo_hoje")
      .gte("created_at", inicioDoDiaNoBrasil(agora).toISOString()),
  ]);

  if (pendencias.error) return [];
  if ((jaHoje.data ?? []).length > 0) return [];

  const vencendo = (pendencias.data ?? []).filter((p) => p.prazo && p.prazo <= hoje);
  if (vencendo.length > 0) {
    const primeira = vencendo[0]!;
    alertas.push({
      tipo: "prazo_hoje",
      mensagem:
        vencendo.length === 1
          ? `Para hoje: ${primeira.titulo}${primeira.com_quem ? ` (${primeira.com_quem})` : ""}.`
          : `${vencendo.length} tarefas para hoje ou atrasadas. A primeira: ${primeira.titulo}.`,
      metadata: { ids: vencendo.map((p) => p.id) },
    });
  }

  return alertas;
}


/** Para onde o toque no aviso leva. */
export function urlDoAlertaDoPosto(tipo: TipoAlerta): string | null {
  if (tipo === "compromisso_perto") return "/agenda";
  if (
    tipo === "bloco_atrasado" ||
    tipo === "prazo_hoje" ||
    tipo === "aprovacao_parada" ||
    tipo === "resumo_pendente" ||
    tipo === "indicador_vazio"
  ) {
    return "/posto";
  }
  return null;
}
