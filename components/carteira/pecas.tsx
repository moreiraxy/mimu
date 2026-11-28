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
 * VIDRO E COR, a pedido dela: "a transparência ainda da Apple e aqueles
 * widgets" e, na segunda rodada, "tá muito escuro, sem graça (...) não esse
 * verde". A paleta é a azul do iOS (`[data-paleta="azul"]`), e cada widget
 * tem o ícone num quadradinho colorido, como os do iPhone.
 *
 * A estrutura é de CRM: lista com linha e fio, estágio do cliente em selo,
 * tarefa com dono e hora.
 */

export const CARTAO = "vidro-card rounded-[24px]";

/** As cores dos quadradinhos de ícone — as do sistema da Apple, sem verde. */
export const TONS = {
  azul: "bg-[#0A84FF] text-white",
  laranja: "bg-[#FF9500] text-white",
  roxo: "bg-[#AF52DE] text-white",
  rosa: "bg-[#FF2D55] text-white",
  indigo: "bg-[#5856D6] text-white",
  ciano: "bg-[#32ADE6] text-white",
} as const;
export type Tom = keyof typeof TONS;

/** Iniciais numa bolinha colorida, a cor fixa por nome. */
export function Iniciais({ nome, className }: { nome: string; className?: string }) {
  const tons = Object.values(TONS);
  let h = 0;
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) | 0;
  const letras =
    nome
      .split(" ")
      .filter((p) => p.length > 2 || p === p.toUpperCase())
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || nome.slice(0, 1).toUpperCase();
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-[14px] font-bold",
        tons[Math.abs(h) % tons.length],
        className,
      )}
    >
      {letras}
    </span>
  );
}
export const ROTULO =
  "text-[11px] font-bold uppercase tracking-[0.08em] text-neutro-muted";
export const CAMPO =
  "w-full min-w-0 rounded-[12px] border border-neutro-border bg-superficie/60 px-3 py-2.5 text-base text-escuro placeholder:text-neutro-muted outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 md:text-sm";

// ------------------------------------------------------------------ widget

export function Widget({
  href,
  aoTocar,
  icone: Icone,
  rotulo,
  valor,
  detalhe,
  tom = "azul",
  destaque = false,
  className,
}: {
  href?: string;
  aoTocar?: () => void;
  icone: typeof Clock;
  rotulo: string;
  valor: string;
  detalhe?: string;
  tom?: Tom;
  /** O widget cheio, em degradê azul — um por tela, o mais importante. */
  destaque?: boolean;
  className?: string;
}) {
  const classe = cn(
    "relative block overflow-hidden rounded-[24px] p-4 text-left transition active:scale-[0.97]",
    destaque
      ? "bg-gradient-to-br from-[#2E9BFF] via-[#0A84FF] to-[#5856D6] text-white shadow-[0_10px_30px_-10px_rgba(10,132,255,0.6)]"
      : "vidro-card",
    className,
  );
  const dentro = (
    <>
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-[10px]",
          destaque ? "bg-white/25 text-white" : TONS[tom],
        )}
      >
        <Icone className="size-[18px]" strokeWidth={2.4} />
      </span>
      <p
        className={cn(
          "mt-3 truncate text-[32px] font-bold leading-none tracking-tight",
          destaque ? "text-white" : "text-escuro",
        )}
      >
        {valor}
      </p>
      <p
        className={cn(
          "mt-1.5 truncate text-[13px] font-bold",
          destaque ? "text-white" : "text-escuro",
        )}
      >
        {rotulo}
      </p>
      {detalhe && (
        <p
          className={cn(
            "truncate text-[12px]",
            destaque ? "text-white/80" : "text-neutro-muted",
          )}
        >
          {detalhe}
        </p>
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

const COR_DO_ESTAGIO: Record<StatusCarteira, string> = {
  negociacao: "bg-[#AF52DE]/10 text-[#8E3CC0] dark:bg-[#AF52DE]/25 dark:text-[#E2B6FF]",
  implantacao: "bg-ambar-light text-ambar-texto",
  ativo: "bg-primary-light text-primary-forte",
  pausado: "bg-escuro/[0.08] text-neutro-muted-strong",
  encerrado: "bg-escuro/[0.08] text-neutro-muted-strong",
};

export function SeloEstagio({ status }: { status: StatusCarteira }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
        COR_DO_ESTAGIO[status],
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
        quando === id ? "bg-primary text-primary-text" : "bg-primary-light text-primary-forte",
      )}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={salvar} className={cn(CARTAO, "p-3")}>
      <div className="flex items-center gap-2">
        <span className="ml-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-text">
          <Plus className="size-4" strokeWidth={2.6} />
        </span>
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
            className="h-9 shrink-0 rounded-full bg-primary px-4 text-[13px] font-bold text-primary-text disabled:opacity-50"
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
                <Bell className="size-3.5 text-primary-forte" />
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
          <p className={cn(ROTULO, "mb-2 px-1", grupo === "atrasadas" ? "text-ambar-texto" : grupo === "hoje" && "text-primary-forte")}>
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
          className="group mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 border-primary/50 transition hover:border-primary hover:bg-primary active:scale-90"
        >
          <Check className="size-3 text-transparent group-hover:text-white" strokeWidth={3} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug text-escuro">{tarefa.titulo}</p>
          {(cliente || quando) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
              {cliente && (
                <Link
                  href={`/carteira/${cliente.id}`}
                  className="rounded-full bg-primary-light px-2 py-0.5 font-bold text-primary-forte"
                >
                  {cliente.nome}
                </Link>
              )}
              {quando && (
                <span
                  className={cn(
                    "flex items-center gap-1",
                    atrasada ? "font-bold text-ambar-texto" : "text-neutro-muted",
                  )}
                >
                  {tarefa.lembrar_em ? <Bell className="size-3 text-primary-forte" /> : <Clock className="size-3" />}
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
      className="flex h-8 items-center gap-1 rounded-full bg-primary-light px-3 text-[13px] font-bold text-primary-forte"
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
