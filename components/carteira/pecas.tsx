"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Bell, Check, ChevronRight, Clock, MoreVertical, Plus, Trash2 } from "lucide-react";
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
 * verde". Em 02/12/2026 virou a paleta Aura (`[data-paleta="aura"]`), das
 * referências do Pinterest que ela mandou "ao pé da letra".
 *
 * A estrutura é de CRM: lista com linha e fio, estágio do cliente em selo,
 * tarefa com dono e hora.
 */

export const CARTAO = "vidro-card rounded-[24px]";

/** As cores dos quadradinhos de ícone — as do sistema da Apple, sem verde. */
export const TONS = {
  azul: "bg-[#7C5CFF] text-white",
  laranja: "bg-[#FF9500] text-white",
  roxo: "bg-[#E056C9] text-white",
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

/**
 * O WIDGET DA AURA (02/12/2026), copiado das referências dela ("Heart rate ·
 * online · 67 BPM"): o rótulo em cima com a setinha, uma linha cinza
 * embaixo dele, e o número GIGANTE e fino no pé, com a unidade miúda ao lado.
 * Sem quadradinho de ícone — nas referências não há nenhum.
 *
 * `grafico` é a curva de área das referências, e só entra com dado de
 * verdade (uma série que existe), nunca enfeite.
 */
export function Widget({
  href,
  aoTocar,
  rotulo,
  valor,
  unidade,
  detalhe,
  tom,
  destaque = false,
  grafico,
  extra,
  className,
}: {
  href?: string;
  aoTocar?: () => void;
  /** Aceito por compatibilidade; o widget da Aura não desenha ícone. */
  icone?: typeof Clock;
  rotulo: string;
  valor: string;
  /** A unidade miúda ao lado do número: "tarefas", "BPM". */
  unidade?: string;
  detalhe?: string;
  /** Só "laranja" muda algo: o número fica âmbar (o que está atrasado). */
  tom?: Tom;
  /** O cartão cheio, em roxo — um por tela, o mais importante. */
  destaque?: boolean;
  grafico?: number[];
  /** Algo pequeno entre o rótulo e o número (ex.: as bolinhas dos clientes). */
  extra?: React.ReactNode;
  className?: string;
}) {
  const classe = cn(
    "relative flex min-h-[156px] flex-col overflow-hidden rounded-[24px] p-4 text-left transition active:scale-[0.97]",
    destaque
      ? "bg-gradient-to-br from-[#7B5CFF] via-[#6343F5] to-[#4E2FD6] text-white shadow-[0_14px_40px_-14px_rgba(108,71,255,0.75)]"
      : "vidro-card",
    className,
  );
  const dentro = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className={cn("truncate text-[15px] font-medium", destaque ? "text-white" : "text-escuro")}>
          {rotulo}
        </p>
        <ChevronRight
          className={cn("mt-0.5 size-4 shrink-0", destaque ? "text-white/70" : "text-neutro-muted")}
        />
      </div>
      {detalhe && (
        <p className={cn("mt-0.5 truncate text-[13px]", destaque ? "text-white/70" : "text-neutro-muted")}>
          {detalhe}
        </p>
      )}
      {extra && <div className="mt-3">{extra}</div>}
      {grafico && grafico.length > 1 && (
        <CurvaDeArea valores={grafico} className="pointer-events-none absolute bottom-[58px] right-0 h-[40px] w-[62%]" />
      )}
      <p className="mt-auto flex items-baseline gap-1.5 pt-4">
        <span
          className={cn(
            "truncate font-light leading-none tracking-[-0.04em] tabular-nums",
            // Dinheiro ("R$ 12.400") não cabe no tamanho de "24".
            valor.length <= 5 ? "text-[44px]" : valor.length <= 9 ? "text-[30px]" : "text-[24px]",
            destaque ? "text-white" : tom === "laranja" ? "text-ambar-texto" : "text-escuro",
          )}
        >
          {valor}
        </span>
        {unidade && (
          <span className={cn("shrink-0 text-[13px]", destaque ? "text-white/70" : "text-neutro-muted")}>
            {unidade}
          </span>
        )}
      </p>
    </>
  );
  if (href) return <Link href={href} className={classe}>{dentro}</Link>;
  return (
    <button type="button" onClick={aoTocar} className={classe}>
      {dentro}
    </button>
  );
}

/** A curva de área das referências: roxa, mais forte à direita, sumindo embaixo. */
export function CurvaDeArea({ valores, className }: { valores: number[]; className?: string }) {
  const id = useId();
  const max = Math.max(...valores, 1);
  const min = Math.min(...valores, 0);
  const pts = valores.map((v, i) => [
    (i / (valores.length - 1)) * 100,
    38 - ((v - min) / (max - min || 1)) * 34,
  ]);
  // Curva suave: cada trecho é uma bézier com os controles no meio do caminho.
  let linha = `M ${pts[0]![0]} ${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const mx = (x0! + x1!) / 2;
    linha += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-h`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="rgb(var(--primary))" stopOpacity="0.15" />
          <stop offset="1" stopColor="rgb(var(--primary))" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id={`${id}-v`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-m`}>
          <rect x="0" y="0" width="100" height="40" fill={`url(#${id}-v)`} />
        </mask>
      </defs>
      <path d={`${linha} L 100 40 L 0 40 Z`} fill={`url(#${id}-h)`} mask={`url(#${id}-m)`} />
      <path d={linha} fill="none" stroke={`url(#${id}-h)`} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** As iniciais dos clientes empilhadas, como os avatares das referências. */
export function RostosEmpilhados({ nomes, max = 4 }: { nomes: string[]; max?: number }) {
  const resto = nomes.length - max;
  return (
    <div className="flex items-center">
      {nomes.slice(0, max).map((n, i) => (
        <Iniciais
          key={`${n}-${i}`}
          nome={n}
          className={cn("size-8 text-[11px] ring-2 ring-fundo", i > 0 && "-ml-2.5")}
        />
      ))}
      {resto > 0 && (
        <span className="-ml-2.5 flex size-8 items-center justify-center rounded-full bg-escuro/10 text-[11px] font-medium text-escuro ring-2 ring-fundo">
          +{resto}
        </span>
      )}
    </div>
  );
}

/**
 * A PÍLULA DE FILTRO das referências: a escolhida clara (lilás quase branco,
 * letra escura) no escuro, roxa no claro; as outras só com contorno.
 */
export function pilula(ativa: boolean): string {
  return cn(
    "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] transition",
    ativa
      ? "bg-primary text-primary-text dark:bg-gradient-to-r dark:from-[#D8C8FF] dark:to-white dark:text-[#1A1033]"
      : "border border-escuro/15 text-neutro-muted-strong hover:border-escuro/30",
  );
}

/** Título de seção das referências: "Your activity  >". */
export const TITULO_SECAO = "text-[19px] font-normal tracking-[-0.02em] text-escuro";

// ------------------------------------------------------------ selo de estágio

const COR_DO_ESTAGIO: Record<StatusCarteira, string> = {
  negociacao: "bg-[#E056C9]/10 text-[#8E3CC0] dark:bg-[#E056C9]/25 dark:text-[#E2B6FF]",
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
      className={cn(pilula(quando === id), "h-8 px-3.5 text-[13px]")}
    >
      {label}
    </button>
  );

  return (
    // O campo de mensagem das referências ("Enter Message  ⊕"): uma cápsula
    // de contorno fino, que só vira cartão quando há o que escolher.
    <form
      onSubmit={salvar}
      className={cn(
        "vidro-card transition-[border-radius]",
        aberto ? "rounded-[26px] p-2" : "rounded-full p-1.5",
      )}
    >
      <div className="flex items-center gap-2 pl-4">
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="O que precisa fazer?"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-escuro outline-none placeholder:text-neutro-muted md:text-[15px]"
        />
        {aberto ? (
          <button
            type="submit"
            disabled={enviando}
            className="h-10 shrink-0 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-text disabled:opacity-50"
          >
            Anotar
          </button>
        ) : (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-escuro/[0.08] text-neutro-muted-strong">
            <Plus className="size-[18px]" strokeWidth={2} />
          </span>
        )}
      </div>

      {aberto && (
        <div className="mt-2 flex flex-col gap-2.5 border-t border-neutro-border px-2 pb-1 pt-3">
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
          <p className="mb-2.5 flex items-baseline justify-between px-1">
            <span className={cn(TITULO_SECAO, grupo === "atrasadas" && "text-ambar-texto")}>
              {ROTULO_DO_GRUPO[grupo]}
            </span>
            <span className="text-[13px] tabular-nums text-neutro-muted">{lista.length}</span>
          </p>
          <ul className="flex flex-col gap-2">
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
    // Cada tarefa num cartão próprio, como o "History" das referências.
    <li className="vidro-card rounded-[18px] px-4 py-3.5">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onConcluir(tarefa.id)}
          aria-label="Concluir"
          className="group mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 ring-1 ring-primary/40 transition hover:bg-primary active:scale-90"
        >
          <Check className="size-3.5 text-primary-forte/60 group-hover:text-white" strokeWidth={2.6} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug text-escuro">{tarefa.titulo}</p>
          {(cliente || quando) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
              {cliente && (
                <Link
                  href={`/carteira/${cliente.id}`}
                  className="rounded-full bg-primary-light px-2 py-0.5 font-medium text-primary-forte"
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
          <MoreVertical className="size-4" />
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
      className="flex h-8 items-center gap-1 rounded-full border border-escuro/15 px-3 text-[13px] text-escuro"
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
