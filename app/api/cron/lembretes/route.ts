import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { enviarPushParaEmpresa } from "@/lib/push";

/**
 * O LEMBRETE COM HORA MARCADA — chamado pelo agendador do banco a cada minuto
 * (migration 20261128120000).
 *
 * Pedido dela: "algumas tarefas eu quero ser lembrada no meu celular e o
 * orquestrador não faz isso para mim (...) eu preciso que a Mimu lembre".
 *
 * Dois tipos de lembrete:
 *   - tarefa sem hora marcada com `lembrar_em` vencido e ainda não avisado;
 *   - reunião (da agenda da Mimu, ou compromisso com hora vindo do Orquestra):
 *     avisa 1 h, 30 min e 5 min antes, e na hora (pedido de 30/11/2026). Quem
 *     escolhe o marco e trava contra repetir é a função `reunioes_para_avisar`
 *     (migration 20261130120000).
 *
 * A TRAVA CONTRA REPETIR das tarefas é o update condicional: só a execução que
 * conseguir marcar `lembrete_enviado_em` (de nulo para agora) manda o push.
 *
 * Só contas com o módulo 'posto'. As contas de salão têm o fluxo delas.
 */

/** "Em 1 hora", "Em 30 min", "Em 5 min", "Agora". */
function quantoFalta(minutos: number): string {
  if (minutos <= 0) return "Agora";
  if (minutos >= 55) return "Em 1 hora";
  return `Em ${minutos} min`;
}
/** Lembrete atrasado mais que isso (servidor fora do ar) não sai mais. */
const VALIDADE_HORAS = 12;

let segredoEmCache: string | null = null;

async function autorizado(request: Request): Promise<boolean> {
  if (!segredoEmCache) {
    const { data, error } = await createServiceClient().rpc("obter_segredo_cron");
    if (error || !data) {
      console.error("Lembretes: não consegui ler o segredo.", error);
      return false;
    }
    segredoEmCache = data;
  }
  return (request.headers.get("authorization") ?? "") === `Bearer ${segredoEmCache}`;
}

function horaNoBrasil(instante: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(instante));
}

export async function POST(request: Request) {
  if (!(await autorizado(request))) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  }

  const supabase = createServiceClient();
  const agora = new Date();
  const agoraISO = agora.toISOString();

  const { data: empresas, error } = await supabase
    .from("empresas")
    .select("id, suspensa_em")
    .contains("modulos_ativos", ["posto"]);
  if (error) {
    console.error("Lembretes: falha ao listar contas.", error);
    return NextResponse.json({ error: "Falha ao listar contas." }, { status: 500 });
  }
  const ids = (empresas ?? []).filter((e) => !e.suspensa_em).map((e) => e.id);
  if (ids.length === 0) return NextResponse.json({ tarefas: 0, reunioes: 0 });

  // ------------------------------------------------------------------ tarefas
  const { data: tarefas } = await supabase
    .from("posto_pendencias")
    .update({ lembrete_enviado_em: agoraISO })
    .in("empresa_id", ids)
    .eq("status", "aberta")
    .is("lembrete_enviado_em", null)
    .eq("avisar_antes", false)
    .lte("lembrar_em", agoraISO)
    .gte("lembrar_em", new Date(agora.getTime() - VALIDADE_HORAS * 3600_000).toISOString())
    .select("id, empresa_id, titulo, cliente_id");

  // ----------------------------------------------------------------- reuniões
  const { data: reunioes, error: erroReunioes } = await supabase.rpc("reunioes_para_avisar", {
    p_empresas: ids,
  });
  if (erroReunioes) console.error("Lembretes: falha nas reuniões.", erroReunioes);

  // O nome do cliente vai no título da notificação: "Estimóvel" diz mais, de
  // relance na tela bloqueada, do que "Mimu".
  const idsDeCliente = [
    ...(tarefas ?? []).map((t) => t.cliente_id),
    ...(reunioes ?? []).map((r) => r.cliente_id),
  ].filter((x): x is string => Boolean(x));
  const nomes = new Map<string, string>();
  if (idsDeCliente.length > 0) {
    const { data } = await supabase
      .from("carteira_clientes")
      .select("id, nome")
      .in("id", idsDeCliente);
    for (const c of data ?? []) nomes.set(c.id, c.nome);
  }

  const avisos: { empresaId: string; titulo: string; corpo: string; url: string }[] = [
    ...(tarefas ?? []).map((t) => ({
      empresaId: t.empresa_id,
      titulo: (t.cliente_id && nomes.get(t.cliente_id)) || "Lembrete",
      corpo: t.titulo,
      url: t.cliente_id ? `/carteira/${t.cliente_id}` : "/posto",
    })),
    ...(reunioes ?? []).map((r) => {
      const cliente = r.cliente_id ? nomes.get(r.cliente_id) : null;
      const hora = horaNoBrasil(r.quando);
      return {
        empresaId: r.empresa_id,
        titulo: `${quantoFalta(r.minutos)} · ${cliente ? `${cliente} · ` : ""}${hora}`,
        corpo: r.titulo,
        url: r.origem === "tarefa"
          ? (r.cliente_id ? `/carteira/${r.cliente_id}` : "/posto")
          : (r.cliente_id ? `/carteira/${r.cliente_id}` : "/agenda"),
      };
    }),
  ];

  for (const aviso of avisos) {
    try {
      // Fica também no sininho do app, para quem não viu a notificação.
      await supabase.from("alertas_mimu").insert({
        empresa_id: aviso.empresaId,
        tipo: "lembrete",
        mensagem: `${aviso.titulo}: ${aviso.corpo}`,
        metadata: { url: aviso.url },
      });
      await enviarPushParaEmpresa(
        supabase as unknown as Parameters<typeof enviarPushParaEmpresa>[0],
        aviso.empresaId,
        { title: aviso.titulo, body: aviso.corpo, url: aviso.url },
      );
    } catch (err) {
      console.error("Lembretes: aviso falhou.", {
        empresaId: aviso.empresaId,
        erro: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return NextResponse.json({
    tarefas: tarefas?.length ?? 0,
    reunioes: reunioes?.length ?? 0,
  });
}
