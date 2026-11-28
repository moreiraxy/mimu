"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Check, Clock, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import {
  ROTULO_DO_GRUPO,
  agruparTarefas,
  instanteNoBrasil,
  quandoCurto,
  rotuloDoEstagio,
  type ClienteDaCarteira,
  type Tarefa,
} from "@/lib/carteira";
import type { NovaTarefa } from "@/hooks/useCarteira";
import type { StatusCarteira } from "@/types/database";
import { cn } from "@/lib/utils";

/**
 * As peças da carteira.
 *
 * VIDRO DE NOVO, a pedido dela: "a transparência ainda da Apple e aqueles
 * widgets". O posto anterior era chapado (cara de Notion); a cor continua
 * fora — a paleta grafite segue ligada —, e o que volta é a superfície de
 * vidro (`vidro-card`) e o canto redondo dos widgets do iPhone.
 *
 * A estrutura é de CRM: lista com linha e fio, estágio do cliente em selo,
 * tarefa com dono e hora.
 */

export const CARTAO = "vidro-card rounded-[22px]";
export const ROTULO =
  "text-[11px] font-bold uppercase tracking-[0.08em] text-neutro-muted";
export const CAMPO =
  "w-full min-w-0 rounded-[12px] border border-neutro-border bg-escuro/[0.04] px-3 py-2.5 text-base text-escuro placeholder:text-neutro-muted outline-none transition-colors focus:border-escuro/40 md:text-sm";

// ------------------------------------------------------------------ widget

export function Widget({
  href,
  aoTocar,
  icone: Icone,
  rotulo,
  valor,
  detalhe,
  alerta = false,
  className,
}: {
  href?: string;
  aoTocar?: () => void;
  icone: typeof Clock;
  rotulo: string;
  valor: string;
  detalhe?: string;
  alerta?: boolean;
  className?: string;
}) {
  const classe = cn(
    CARTAO,
    "block p-4 text-left transition active:scale-[0.98]",
    alerta && "ring-1 ring-erro/50",
    className,
  );
  const dentro = (
    <>
      <div className="flex items-center gap-1.5">
        <Icone className={cn("size-4", alerta ? "text-erro" : "text-neutro-muted")} />
        <span className={ROTULO}>{rotulo}</span>
      </div>
      <p className="mt-2 truncate text-[28px] font-bold leading-none tracking-tight text-escuro">
        {valor}
      </p>
      {detalhe && (
        <p className="mt-1.5 truncate text-[12px] text-neutro-muted">{detalhe}</p>
      )}
    </>
  );
  if (href) return <Link href={href} className={classe}>{dentro}</Link>;
  return (
    <button type="button" onClick={aoTocar} className={classe}>
      {dentro}
    </button>
  );
}

// ------------------------------------------------------------ selo de estágio

export function SeloEstagio({ status }: { status: StatusCarteira }) {
  const aceso = status === "ativo" || status === "implantacao";
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
        aceso ? "bg-escuro text-fundo" : "bg-escuro/[0.07] text-neutro-muted",
      )}
    >
      {rotuloDoEstagio(status)}
    </span>
  );
}

// ------------------------------------------------------------- anotar tarefa

type Quando = "sem" | "hoje" | "amanha" | "outro";

function amanhaDe(hoje: string): string {
  const [a, m, d] = hoje.split("-").map(Number);
  return new Date(Date.UTC(a!, m! - 1, d! + 1)).toISOString().slice(0, 10);
}

/**
 * Anotar é uma linha. Título, e se quiser: de qual cliente e quando lembrar.
 * Com hora, o celular toca na hora. Só com dia, ela é lembrada às 9:00.
 */
export function AnotarTarefa({
  clientes,
  clienteFixo,
  onCriar,
}: {
  clientes: ClienteDaCarteira[];
  /** Na ficha do cliente, o dono já está decidido. */
  clienteFixo?: string;
  onCriar: (t: NovaTarefa) => Promise<boolean>;
}) {
  const hoje = dataDeHojeNoBrasil();
  const [titulo, setTitulo] = useState("");
  const [clienteId, setClienteId] = useState<string>(clienteFixo ?? "");
  const [quando, setQuando] = useState<Quando>("sem");
  const [data, setData] = useState(hoje);
  const [hora, setHora] = useState("");
  const [enviando, setEnviando] = useState(false);
  const aberto = titulo.trim().length > 0;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || enviando) return;
    const dia =
      quando === "hoje" ? hoje : quando === "amanha" ? amanhaDe(hoje) : quando === "outro" ? data : null;
    setEnviando(true);
    const ok = await onCriar({
      titulo: titulo.trim(),
      clienteId: clienteFixo ?? (clienteId || null),
      lembrarEm: dia && hora ? instanteNoBrasil(dia, hora) : null,
      prazo: dia,
    });
    setEnviando(false);
    if (ok) {
      setTitulo("");
      setQuando("sem");
      setHora("");
    }
  }

  const chip = (id: Quando, label: string) => (
    <button
      type="button"
      onClick={() => setQuando(quando === id ? "sem" : id)}
      className={cn(
        "h-8 rounded-full px-3 text-[13px] font-bold transition",
        quando === id ? "bg-escuro text-fundo" : "bg-escuro/[0.06] text-escuro",
      )}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={salvar} className={cn(CARTAO, "p-3")}>
      <div className="flex items-center gap-2">
        <Plus className="ml-1 size-4 shrink-0 text-neutro-muted" />
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="O que precisa fazer?"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-escuro outline-none placeholder:text-neutro-muted md:text-[15px]"
        />
        {aberto && (
          <button
            type="submit"
            disabled={enviando}
            className="h-9 shrink-0 rounded-full bg-escuro px-4 text-[13px] font-bold text-fundo disabled:opacity-50"
          >
            Anotar
          </button>
        )}
      </div>

      {aberto && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-neutro-border pt-3">
          {!clienteFixo && clientes.length > 0 && (
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className={CAMPO}
              aria-label="Cliente"
            >
              <option value="">Sem cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {chip("hoje", "Hoje")}
            {chip("amanha", "Amanhã")}
            {chip("outro", "Outro dia")}
            {quando === "outro" && (
              <input
                type="date"
                value={data}
                min={hoje}
                onChange={(e) => setData(e.target.value)}
                className={cn(CAMPO, "h-8 w-auto py-0")}
                aria-label="Dia"
              />
            )}
            {quando !== "sem" && (
              <label className="flex items-center gap-1.5">
                <Bell className="size-3.5 text-neutro-muted" />
                <input
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  className={cn(CAMPO, "h-8 w-auto py-0")}
                  aria-label="Hora do lembrete"
                />
              </label>
            )}
          </div>
          {quando !== "sem" && (
            <p className="text-[12px] text-neutro-muted">
              {hora
                ? `O celular avisa às ${hora}.`
                : "Sem hora: aviso às 9:00 do dia."}
            </p>
          )}
        </div>
      )}
    </form>
  );
}

// ------------------------------------------------------------ lista de tarefas

export function ListaDeTarefas({
  tarefas,
  clientes,
  mostrarCliente = true,
  vazio = "Nada para fazer.",
  onConcluir,
  onApagar,
  onAdiar,
}: {
  tarefas: Tarefa[];
  clientes: ClienteDaCarteira[];
  mostrarCliente?: boolean;
  vazio?: string;
  onConcluir: (id: string) => void;
  onApagar: (id: string) => void;
  onAdiar: (t: Tarefa, para: "1h" | "amanha") => void;
}) {
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]));
  const grupos = agruparTarefas(tarefas);

  if (grupos.length === 0) {
    return (
      <div className={cn(CARTAO, "px-5 py-6 text-center text-[14px] text-neutro-muted")}>
        {vazio}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {grupos.map(({ grupo, tarefas: lista }) => (
        <section key={grupo}>
          <p className={cn(ROTULO, "mb-2 px-1", grupo === "atrasadas" && "text-erro")}>
            {ROTULO_DO_GRUPO[grupo]} · {lista.length}
          </p>
          <ul className={cn(CARTAO, "px-4")}>
            {lista.map((t) => (
              <LinhaDeTarefa
                key={t.id}
                tarefa={t}
                cliente={
                  mostrarCliente && t.cliente_id
                    ? { id: t.cliente_id, nome: nomes.get(t.cliente_id) ?? "" }
                    : null
                }
                atrasada={grupo === "atrasadas"}
                onConcluir={onConcluir}
                onApagar={onApagar}
                onAdiar={onAdiar}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LinhaDeTarefa({
  tarefa,
  cliente,
  atrasada,
  onConcluir,
  onApagar,
  onAdiar,
}: {
  tarefa: Tarefa;
  cliente: { id: string; nome: string } | null;
  atrasada: boolean;
  onConcluir: (id: string) => void;
  onApagar: (id: string) => void;
  onAdiar: (t: Tarefa, para: "1h" | "amanha") => void;
}) {
  const [menu, setMenu] = useState(false);
  const quando = quandoCurto(tarefa);

  return (
    <li className="border-b border-neutro-border py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onConcluir(tarefa.id)}
          aria-label="Concluir"
          className="mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-escuro/30 transition hover:border-escuro active:scale-90"
        >
          <Check className="size-3 text-transparent hover:text-escuro" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug text-escuro">{tarefa.titulo}</p>
          {(cliente || quando) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
              {cliente && (
                <Link
                  href={`/carteira/${cliente.id}`}
                  className="rounded-full bg-escuro/[0.07] px-2 py-0.5 font-bold text-escuro"
                >
                  {cliente.nome}
                </Link>
              )}
              {quando && (
                <span
                  className={cn(
                    "flex items-center gap-1",
                    atrasada ? "font-bold text-erro" : "text-neutro-muted",
                  )}
                >
                  {tarefa.lembrar_em ? <Bell className="size-3" /> : <Clock className="size-3" />}
                  {quando}
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-label="Mais opções"
          className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-neutro-muted hover:bg-escuro/[0.06]"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </div>
      {menu && (
        <div className="mt-2 flex flex-wrap gap-2 pl-[34px]">
          <BotaoMiudo onClick={() => { setMenu(false); onAdiar(tarefa, "1h"); }}>
            Daqui 1 hora
          </BotaoMiudo>
          <BotaoMiudo onClick={() => { setMenu(false); onAdiar(tarefa, "amanha"); }}>
            Amanhã 9:00
          </BotaoMiudo>
          <BotaoMiudo onClick={() => { setMenu(false); onApagar(tarefa.id); }}>
            <Trash2 className="size-3.5" /> Apagar
          </BotaoMiudo>
        </div>
      )}
    </li>
  );
}

function BotaoMiudo({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 items-center gap-1 rounded-full bg-escuro/[0.06] px-3 text-[13px] font-bold text-escuro"
    >
      {children}
    </button>
  );
}

/** O que os botões de adiar calculam. */
export function adiamento(para: "1h" | "amanha"): { lembrarEm: string; prazo: string } {
  if (para === "1h") {
    const d = new Date(Date.now() + 3600 * 1000);
    return { lembrarEm: d.toISOString(), prazo: dataDeHojeNoBrasil(d) };
  }
  const amanha = amanhaDe(dataDeHojeNoBrasil());
  return { lembrarEm: instanteNoBrasil(amanha, "09:00"), prazo: amanha };
}
