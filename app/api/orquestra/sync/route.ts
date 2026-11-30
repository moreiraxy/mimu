import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import {
  clienteDoTitulo,
  paraDesejados,
  planejar,
  type AfazerDoOrquestra,
  type ItemDoOrquestra,
  type LinhaNaMimu,
} from "@/lib/orquestra";
import type { Database } from "@/types/database";

/**
 * O Orquestra (no Mac dela) manda a agenda inteira; a Mimu põe em dia a
 * lista do celular e devolve o que foi concluído por lá.
 *
 * Sem sessão: quem autentica é o token guardado em ~/.orquestra/mimu.json,
 * conferido pelo hash em `integracoes`. O token também diz DE QUAL CONTA é a
 * agenda — a rota nunca aceita empresa no corpo.
 */

const LIMITE = 1000;

export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (token.length < 32) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  }

  const supabase = createServiceClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: chave } = await supabase
    .from("integracoes")
    .select("id, empresa_id")
    .eq("nome", "orquestra")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!chave) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  let corpo: { itens?: unknown; afazeres?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }
  const itens = (Array.isArray(corpo.itens) ? corpo.itens : []).slice(0, LIMITE) as ItemDoOrquestra[];
  const afazeres = (Array.isArray(corpo.afazeres) ? corpo.afazeres : []).slice(0, LIMITE) as AfazerDoOrquestra[];

  const { data: existentes, error } = await supabase
    .from("posto_pendencias")
    .select("id, origem_id, titulo, detalhe, lembrar_em, prazo, status, avisar_antes")
    .eq("empresa_id", chave.empresa_id)
    .eq("origem", "orquestra");
  if (error) {
    console.error("Orquestra: falha ao ler a lista.", error);
    return NextResponse.json({ error: "Falha ao ler." }, { status: 500 });
  }

  // Para ligar a tarefa nova ao cliente que o título cita.
  const { data: clientes } = await supabase
    .from("carteira_clientes")
    .select("id, nome")
    .eq("empresa_id", chave.empresa_id);

  const acoes = planejar(paraDesejados(itens, afazeres), (existentes ?? []) as LinhaNaMimu[]);
  const devolver: { tipo: "item" | "todo"; id: string }[] = [];
  let gravadas = 0;

  for (const a of acoes) {
    if (a.tipo === "devolver") {
      const [tipo, id] = a.origem_id.split(":") as ["item" | "todo", string];
      devolver.push({ tipo, id });
      continue;
    }
    if (a.tipo === "inserir") {
      const { error: e } = await supabase.from("posto_pendencias").insert({
        empresa_id: chave.empresa_id,
        origem: "orquestra",
        origem_id: a.linha.origem_id,
        cliente_id: clienteDoTitulo(a.linha.titulo, clientes ?? []),
        titulo: a.linha.titulo,
        detalhe: a.linha.detalhe,
        lembrar_em: a.linha.lembrar_em,
        prazo: a.linha.prazo,
        avisar_antes: a.linha.avisar_antes,
        // O que já passou ao chegar não toca: seria um susto atrasado.
        lembrete_enviado_em:
          a.linha.lembrar_em && new Date(a.linha.lembrar_em) <= new Date()
            ? new Date().toISOString()
            : null,
        tipo: "tarefa",
        frente: "produto",
      });
      if (!e) gravadas += 1;
      continue;
    }
    const mudancas: Database["public"]["Tables"]["posto_pendencias"]["Update"] = { ...a.mudancas };
    if (a.reabrirLembrete) {
      const quando = (a.mudancas.lembrar_em ?? null) as string | null;
      mudancas.lembrete_enviado_em =
        quando && new Date(quando) <= new Date() ? new Date().toISOString() : null;
      // Hora nova: os avisos de antes (1 h, 30 min, 5 min) valem de novo.
      mudancas.avisos_enviados = [];
    }
    if (a.mudancas.status === "feita") mudancas.concluida_em = new Date().toISOString();
    const { error: e } = await supabase.from("posto_pendencias").update(mudancas).eq("id", a.id);
    if (!e) gravadas += 1;
  }

  await supabase
    .from("integracoes")
    .update({ ultimo_uso_em: new Date().toISOString() })
    .eq("id", chave.id);

  return NextResponse.json({ gravadas, devolver });
}
