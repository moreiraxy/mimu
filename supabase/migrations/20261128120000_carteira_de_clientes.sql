-- A CARTEIRA DE CLIENTES: a Mimu deixa de ser o painel de SDR e vira o CRM
-- pessoal de quem atende clientes do CRM.
--
-- Pedido dela (28/11/2026): "aquele painel não me ajuda, só me atrapalha (...)
-- aquela parte de SDR, de cuidar de lead, você pode tirar. (...) eu gostaria de
-- ter controle total desses clientes ali, facinho: cliente X, o que eu preciso
-- fazer com esse cliente? (...) algumas tarefas eu quero ser lembrada no meu
-- celular e o orquestrador não faz isso para mim."
--
-- Três mudanças:
--
--   1. `carteira_clientes` — os clientes dela (Estimóvel e os que vierem).
--      Tabela NOVA, e não `clientes`: aquela é do produto de salão (fiado,
--      visitas, cliente fiel) e continua servindo as contas de salão.
--   2. A tarefa ganha DONO e HORA. `posto_pendencias` recebe `cliente_id` e
--      `lembrar_em`. Reaproveitar a tabela mantém a IA funcionando: ela já
--      grava pendência pelo app e pelo WhatsApp (lib/mimu/registro.ts).
--   3. Os avisos de SDR param, e nasce o lembrete de verdade: uma tarefa por
--      minuto que procura o que venceu e manda push.

-- ---------------------------------------------------------------------------
-- 1. Os clientes
-- ---------------------------------------------------------------------------
create table if not exists public.carteira_clientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,

  nome text not null,
  status text not null default 'ativo' check (status in (
    'negociacao',   -- ainda vendendo
    'implantacao',  -- fechou, está subindo
    'ativo',        -- rodando
    'pausado',
    'encerrado'
  )),

  contato_nome text,
  contato_telefone text,
  contato_email text,
  site text,
  valor_mensal numeric,
  notas text,

  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists carteira_clientes_empresa_idx
  on public.carteira_clientes (empresa_id, status);

comment on table public.carteira_clientes is
  'Os clientes que ela atende (CRM próprio, implantação, suporte). Diferente de `clientes`, que é do produto de salão.';

-- A trigger set_updated_at mexe em `updated_at`; aqui a coluna é `atualizado_em`.
create or replace function public.set_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

drop trigger if exists set_carteira_clientes_atualizado on public.carteira_clientes;
create trigger set_carteira_clientes_atualizado
  before update on public.carteira_clientes
  for each row execute function public.set_atualizado_em();

alter table public.carteira_clientes enable row level security;
drop policy if exists carteira_clientes_da_empresa on public.carteira_clientes;
create policy carteira_clientes_da_empresa on public.carteira_clientes
  for all using (public.user_owns_empresa(empresa_id))
  with check (public.user_owns_empresa(empresa_id));

-- ---------------------------------------------------------------------------
-- 2. A tarefa ganha cliente e hora de lembrar
-- ---------------------------------------------------------------------------
alter table public.posto_pendencias
  add column if not exists cliente_id uuid
    references public.carteira_clientes(id) on delete set null,
  -- Quando o celular deve tocar. Nulo = tarefa sem lembrete.
  add column if not exists lembrar_em timestamptz,
  -- Quando o lembrete saiu. É a trava contra repetir: a tarefa do minuto só
  -- pega linha com isto nulo, e marca ANTES de mandar.
  add column if not exists lembrete_enviado_em timestamptz;

-- A frente (os cinco cargos) deixa de ser pergunta obrigatória na tela.
alter table public.posto_pendencias alter column frente set default 'produto';

create index if not exists posto_pendencias_lembrete_idx
  on public.posto_pendencias (lembrar_em)
  where lembrete_enviado_em is null and status = 'aberta';

create index if not exists posto_pendencias_cliente_idx
  on public.posto_pendencias (cliente_id);

-- Reunião também tem cliente e também lembra (30 min antes).
alter table public.agendamentos
  add column if not exists carteira_cliente_id uuid
    references public.carteira_clientes(id) on delete set null,
  add column if not exists lembrete_enviado_em timestamptz;

create index if not exists agendamentos_carteira_idx
  on public.agendamentos (carteira_cliente_id);

-- O aviso novo precisa caber no check, senão o insert falha calado.
alter table public.alertas_mimu drop constraint if exists alertas_mimu_tipo_check;
alter table public.alertas_mimu add constraint alertas_mimu_tipo_check
  check (tipo in (
    'sem_venda', 'agendamento_pendente', 'conta_vencida', 'meta_risco',
    'recorde', 'cliente_sumiu', 'estoque_baixo', 'tentativa_prompt_injection',
    'bloco_atrasado', 'prazo_hoje', 'aprovacao_parada', 'compromisso_perto',
    'resumo_pendente', 'indicador_vazio',
    'lembrete'
  ));

-- ---------------------------------------------------------------------------
-- 3. Os horários de SDR saem; entra o lembrete de minuto em minuto
-- ---------------------------------------------------------------------------
do $$
declare
  nome text;
begin
  foreach nome in array array[
    'mimu-posto-0935', 'mimu-posto-0950', 'mimu-posto-1205',
    'mimu-posto-1450', 'mimu-posto-1705', 'mimu-posto-1750',
    'mimu-posto-manha', 'mimu-lembretes'
  ]
  loop
    if exists (select 1 from cron.job where jobname = nome) then
      perform cron.unschedule(nome);
    end if;
  end loop;
end $$;

-- Uma chamada por dia às 9:00 de Brasília (12:00 UTC): "prazo hoje" das
-- tarefas que têm dia mas não têm hora.
select cron.schedule(
  'mimu-posto-manha',
  '0 12 * * *',
  $cmd$
  select net.http_post(
    url := 'https://mimu.pro/api/cron/posto',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'mimu_cron_secret'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $cmd$
);

-- O lembrete: todo minuto. A rota responde rápido quando não há nada.
select cron.schedule(
  'mimu-lembretes',
  '* * * * *',
  $cmd$
  select net.http_post(
    url := 'https://mimu.pro/api/cron/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'mimu_cron_secret'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $cmd$
);

-- ---------------------------------------------------------------------------
-- O primeiro cliente, para a tela não nascer vazia
-- ---------------------------------------------------------------------------
-- Estimóvel: primeiro cliente do CRM próprio (cofre, Estimóvel/00 - Leia
-- primeiro, 26/11/2026). Só na conta dela.
insert into public.carteira_clientes (empresa_id, nome, status, site)
select '05e83d17-b3a7-4a4f-a50a-92ddc5c52326', 'Estimóvel', 'implantacao', 'estmovelcrm.com.br'
where exists (select 1 from public.empresas where id = '05e83d17-b3a7-4a4f-a50a-92ddc5c52326')
  and not exists (
    select 1 from public.carteira_clientes
    where empresa_id = '05e83d17-b3a7-4a4f-a50a-92ddc5c52326' and nome = 'Estimóvel'
  );
