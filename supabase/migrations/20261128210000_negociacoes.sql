-- AS NEGOCIAÇÕES: o funil de vendas dela, para o Financeiro virar painel de CRM.
--
-- Pedido (28/11/2026): "o financeiro tem que ter mais cara de dashboard CRM
-- planilhas (...) quero ganhos previstos, negociações e etapas".
--
-- Uma negociação é dinheiro que AINDA não é certo: tem etapa, chance de
-- fechar e mês previsto. Quando vira dinheiro de verdade, entra como
-- lançamento em `transacoes` (e, se for mensalidade, como valor_mensal do
-- cliente na carteira).
create table if not exists public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  cliente_id uuid references public.carteira_clientes(id) on delete set null,

  titulo text not null,
  valor numeric not null default 0 check (valor >= 0),
  -- Mensalidade (conta todo mês depois de fechar) ou valor único (implantação).
  recorrente boolean not null default false,

  etapa text not null default 'prospeccao' check (etapa in (
    'prospeccao', 'proposta', 'negociacao', 'ganho', 'perdido'
  )),
  -- 0 a 100. Nasce pela etapa, e ela ajusta à mão.
  probabilidade int not null default 20 check (probabilidade between 0 and 100),
  previsao date,
  notas text,

  fechada_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists negociacoes_empresa_idx
  on public.negociacoes (empresa_id, etapa);

drop trigger if exists set_negociacoes_atualizado on public.negociacoes;
create trigger set_negociacoes_atualizado
  before update on public.negociacoes
  for each row execute function public.set_atualizado_em();

alter table public.negociacoes enable row level security;
drop policy if exists negociacoes_da_empresa on public.negociacoes;
create policy negociacoes_da_empresa on public.negociacoes
  for all using (public.user_owns_empresa(empresa_id))
  with check (public.user_owns_empresa(empresa_id));

comment on table public.negociacoes is
  'O funil de vendas: valor, etapa, chance e mês previsto. Dinheiro que ainda não é certo.';
