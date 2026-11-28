"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarPlus, Mail, Phone, Globe, Trash2 } from "lucide-react";
import { useCarteira } from "@/hooks/useCarteira";
import { useToast } from "@/hooks/useToast";
import { PageHeader } from "@/components/PageHeader";
import { SeletorSegmentado } from "@/components/SeletorSegmentado";
import { Skeleton } from "@/components/ui/Skeleton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { dataDeHojeNoBrasil } from "@/lib/datas";
import { ESTAGIOS, instanteNoBrasil, partesNoBrasil, quandoCurto } from "@/lib/carteira";
import {
  AnotarTarefa,
  CAMPO,
  CARTAO,
  Iniciais,
  ListaDeTarefas,
  ROTULO,
  SeloEstagio,
  adiamento,
} from "@/components/carteira/pecas";
import type { StatusCarteira } from "@/types/database";
import { cn } from "@/lib/utils";

type Aba = "fazer" | "agenda" | "ficha";

const ABAS: { id: Aba; label: string }[] = [
  { id: "fazer", label: "O que fazer" },
  { id: "agenda", label: "Reuniões" },
  { id: "ficha", label: "Ficha" },
];

/**
 * A ficha do cliente: "cliente X, o que eu preciso fazer com esse cliente?".
 * A primeira aba é a resposta. Reuniões e dados de contato ficam ao lado.
 */
export default function ClientePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const carteira = useCarteira();
  const { showToast } = useToast();
  const [aba, setAba] = useState<Aba>("fazer");
  const [apagando, setApagando] = useState(false);

  const cliente = carteira.clientes.find((c) => c.id === id) ?? null;
  const tarefas = carteira.tarefas.filter((t) => t.cliente_id === id);
  const reunioes = carteira.reunioes.filter((r) => r.carteira_cliente_id === id);

  if (carteira.loading && !cliente) {
    return (
      <div className="lg:mx-auto lg:max-w-3xl">
        <PageHeader title="Cliente" />
        <Skeleton className="h-64 w-full rounded-[22px]" />
      </div>
    );
  }

  if (!cliente) {
    return (
      <div className="lg:mx-auto lg:max-w-3xl">
        <PageHeader title="Cliente" />
        <p className={cn(CARTAO, "p-5 text-sm text-escuro")}>Cliente não encontrado.</p>
      </div>
    );
  }

  return (
    <div className="lg:mx-auto lg:max-w-3xl">
      <PageHeader title="" />

      <div className="-mt-2 mb-5 flex items-center gap-4">
        <Iniciais nome={cliente.nome} className="size-14 text-[20px]" />
        <div className="min-w-0">
          <h1 className="truncate text-[28px] font-bold leading-tight tracking-tight text-escuro">
            {cliente.nome}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
        <SeloEstagio status={cliente.status} />
        <span className="text-[13px] text-neutro-muted">
          {tarefas.length === 0
            ? "nada em aberto"
            : `${tarefas.length} ${tarefas.length === 1 ? "tarefa" : "tarefas"} em aberto`}
        </span>
          </div>
        </div>
      </div>

      <SeletorSegmentado opcoes={ABAS} valor={aba} onChange={setAba} className="mb-4" />

      {aba === "fazer" && (
        <div className="flex flex-col gap-4">
          <AnotarTarefa
            clientes={carteira.clientes}
            clienteFixo={cliente.id}
            onCriar={async (t) => {
              const ok = await carteira.criarTarefa(t);
              showToast(ok ? "Anotado." : "Não consegui anotar.");
              return ok;
            }}
          />
          <ListaDeTarefas
            tarefas={tarefas}
            clientes={carteira.clientes}
            mostrarCliente={false}
            vazio={`Nada em aberto com ${cliente.nome}.`}
            onConcluir={async (tid) => {
              if (!(await carteira.concluirTarefa(tid))) showToast("Não consegui concluir.");
            }}
            onApagar={async (tid) => {
              if (!(await carteira.apagarTarefa(tid))) showToast("Não consegui apagar.");
            }}
            onAdiar={async (t, para) => {
              const { lembrarEm, prazo } = adiamento(para);
              const ok = await carteira.remarcarTarefa(t.id, lembrarEm, prazo);
              showToast(ok ? "Adiado." : "Não consegui adiar.");
            }}
          />
        </div>
      )}

      {aba === "agenda" && (
        <div className="flex flex-col gap-4">
          <MarcarReuniao
            onMarcar={async (r) => {
              const ok = await carteira.marcarReuniao({ ...r, clienteId: cliente.id });
              showToast(ok ? "Marcado. O celular avisa 30 min antes." : "Não consegui marcar.");
              return ok;
            }}
          />
          {reunioes.length === 0 ? (
            <div className={cn(CARTAO, "px-5 py-6 text-center text-[14px] text-neutro-muted")}>
              Nenhuma reunião nos próximos 30 dias.
            </div>
          ) : (
            <ul className={cn(CARTAO, "px-4")}>
              {reunioes.map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-b border-neutro-border py-3 last:border-b-0">
                  <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-[10px] bg-[#AF52DE]/10 font-mono text-[13px] font-bold tabular-nums text-[#8E3CC0] dark:bg-[#AF52DE]/25 dark:text-[#E2B6FF]">
                    {partesNoBrasil(r.data_hora).hora}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] text-escuro">{r.titulo}</p>
                    <p className="text-[12px] text-neutro-muted">
                      {quandoCurto({ lembrar_em: r.data_hora, prazo: null })}
                      {r.duracao_minutos ? ` · ${r.duracao_minutos} min` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {aba === "ficha" && (
        <Ficha
          key={cliente.id + cliente.atualizado_em}
          cliente={cliente}
          onSalvar={async (m) => {
            const ok = await carteira.atualizarCliente(cliente.id, m);
            showToast(ok ? "Salvo." : "Não consegui salvar.");
          }}
          onApagar={() => setApagando(true)}
        />
      )}

      <ConfirmDialog
        open={apagando}
        title={`Apagar ${cliente.nome}?`}
        description="As tarefas dele continuam na lista, sem cliente."
        confirmLabel="Apagar"
        onCancel={() => setApagando(false)}
        onConfirm={async () => {
          setApagando(false);
          const ok = await carteira.apagarCliente(cliente.id);
          if (ok) router.push("/carteira");
          else showToast("Não consegui apagar.");
        }}
      />
    </div>
  );
}

function MarcarReuniao({
  onMarcar,
}: {
  onMarcar: (r: { titulo: string; dataHora: string; duracaoMinutos: number }) => Promise<boolean>;
}) {
  const [titulo, setTitulo] = useState("Reunião");
  const [data, setData] = useState(dataDeHojeNoBrasil());
  const [hora, setHora] = useState("10:00");
  const [duracao, setDuracao] = useState(60);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!titulo.trim() || !data || !hora) return;
        await onMarcar({ titulo: titulo.trim(), dataHora: instanteNoBrasil(data, hora), duracaoMinutos: duracao });
      }}
      className={cn(CARTAO, "flex flex-col gap-3 p-4")}
    >
      <p className={cn(ROTULO, "flex items-center gap-1.5")}>
        <CalendarPlus className="size-3.5" /> Marcar reunião
      </p>
      <input value={titulo} onChange={(e) => setTitulo(e.target.value)} className={CAMPO} aria-label="Assunto" />
      <div className="grid grid-cols-3 gap-2">
        <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={CAMPO} aria-label="Dia" />
        <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={CAMPO} aria-label="Hora" />
        <select value={duracao} onChange={(e) => setDuracao(Number(e.target.value))} className={CAMPO} aria-label="Duração">
          {[30, 60, 90, 120].map((m) => (
            <option key={m} value={m}>{m} min</option>
          ))}
        </select>
      </div>
      <button type="submit" className="h-11 rounded-[12px] bg-primary text-[14px] font-bold text-primary-text">
        Marcar
      </button>
    </form>
  );
}

function Ficha({
  cliente,
  onSalvar,
  onApagar,
}: {
  cliente: ReturnType<typeof useCarteira>["clientes"][number];
  onSalvar: (m: Record<string, unknown>) => Promise<void>;
  onApagar: () => void;
}) {
  const [f, setF] = useState({
    nome: cliente.nome,
    status: cliente.status,
    contato_nome: cliente.contato_nome ?? "",
    contato_telefone: cliente.contato_telefone ?? "",
    contato_email: cliente.contato_email ?? "",
    site: cliente.site ?? "",
    valor_mensal: cliente.valor_mensal?.toString() ?? "",
    notas: cliente.notas ?? "",
  });
  const [mudou, setMudou] = useState(false);
  useEffect(() => setMudou(false), [cliente.id]);

  const campo = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setF((a) => ({ ...a, [k]: e.target.value }));
      setMudou(true);
    },
  });

  const telefone = f.contato_telefone.replace(/\D/g, "");

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const valor = f.valor_mensal.replace(/\./g, "").replace(",", ".");
        await onSalvar({
          nome: f.nome.trim() || cliente.nome,
          status: f.status as StatusCarteira,
          contato_nome: f.contato_nome.trim() || null,
          contato_telefone: f.contato_telefone.trim() || null,
          contato_email: f.contato_email.trim() || null,
          site: f.site.trim() || null,
          valor_mensal: valor && !Number.isNaN(Number(valor)) ? Number(valor) : null,
          notas: f.notas.trim() || null,
        });
        setMudou(false);
      }}
      className="flex flex-col gap-4"
    >
      {(telefone || f.contato_email || f.site) && (
        <div className="flex flex-wrap gap-2">
          {telefone && (
            <a href={`https://wa.me/55${telefone.replace(/^55/, "")}`} target="_blank" rel="noreferrer" className="flex h-10 items-center gap-1.5 rounded-full bg-primary-light px-4 text-[13px] font-bold text-primary-forte">
              <Phone className="size-4" /> WhatsApp
            </a>
          )}
          {f.contato_email && (
            <a href={`mailto:${f.contato_email}`} className="flex h-10 items-center gap-1.5 rounded-full bg-primary-light px-4 text-[13px] font-bold text-primary-forte">
              <Mail className="size-4" /> E-mail
            </a>
          )}
          {f.site && (
            <a href={f.site.startsWith("http") ? f.site : `https://${f.site}`} target="_blank" rel="noreferrer" className="flex h-10 items-center gap-1.5 rounded-full bg-primary-light px-4 text-[13px] font-bold text-primary-forte">
              <Globe className="size-4" /> Site
            </a>
          )}
        </div>
      )}

      <div className={cn(CARTAO, "grid gap-3 p-4 sm:grid-cols-2")}>
        <Rotulado rotulo="Nome"><input {...campo("nome")} className={CAMPO} /></Rotulado>
        <Rotulado rotulo="Estágio">
          <select {...campo("status")} className={CAMPO}>
            {ESTAGIOS.map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </select>
        </Rotulado>
        <Rotulado rotulo="Contato"><input {...campo("contato_nome")} placeholder="Quem fala por eles" className={CAMPO} /></Rotulado>
        <Rotulado rotulo="Telefone"><input {...campo("contato_telefone")} inputMode="tel" className={CAMPO} /></Rotulado>
        <Rotulado rotulo="E-mail"><input {...campo("contato_email")} type="email" className={CAMPO} /></Rotulado>
        <Rotulado rotulo="Site ou sistema"><input {...campo("site")} className={CAMPO} /></Rotulado>
        <Rotulado rotulo="Valor mensal (R$)"><input {...campo("valor_mensal")} inputMode="decimal" className={CAMPO} /></Rotulado>
      </div>

      <div className={cn(CARTAO, "p-4")}>
        <Rotulado rotulo="Notas">
          <textarea {...campo("notas")} rows={6} placeholder="Combinados, acessos (sem senha), histórico..." className={cn(CAMPO, "resize-y")} />
        </Rotulado>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onApagar} className="flex h-10 items-center gap-1.5 px-2 text-[13px] font-bold text-erro">
          <Trash2 className="size-4" /> Apagar cliente
        </button>
        <button
          type="submit"
          disabled={!mudou}
          className="h-11 rounded-[12px] bg-primary px-6 text-[14px] font-bold text-primary-text disabled:opacity-40"
        >
          Salvar
        </button>
      </div>
    </form>
  );
}

function Rotulado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={ROTULO}>{rotulo}</span>
      {children}
    </label>
  );
}
