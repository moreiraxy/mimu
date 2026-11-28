-- O ORQUESTRA MANDA A AGENDA PARA A MIMU.
--
-- Pedido dela (28/11/2026): "da para conectar a orquestra com esse app? para
-- que vc puxe a agenda de lá e coloque na mimu, e aí quando eu registrar lá
-- subir no meu celular?"
--
-- O Orquestra roda só no Mac dela (localhost:4317). A Mimu não alcança o Mac,
-- então quem fala é ele: a cada mudança na agenda, manda a lista inteira para
-- /api/orquestra/sync. A Mimu devolve o que ela concluiu pelo celular.

-- 1. De onde veio a tarefa. Nulo = anotada na própria Mimu.
alter table public.posto_pendencias
  add column if not exists origem text,
  add column if not exists origem_id text;

create unique index if not exists posto_pendencias_origem_uidx
  on public.posto_pendencias (empresa_id, origem, origem_id)
  where origem is not null;

-- 2. A chave do Orquestra. Guarda só o HASH (sha256) do token: quem lê o
-- banco não consegue se passar pelo Mac dela. Sem policy: só a service role
-- (a rota) lê e escreve.
create table if not exists public.integracoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null,
  token_hash text not null unique,
  ultimo_uso_em timestamptz,
  criado_em timestamptz not null default now()
);

alter table public.integracoes enable row level security;

comment on table public.integracoes is
  'Chaves de programas de fora que escrevem na conta (hoje: o Orquestra do Mac dela). Só o hash do token.';
