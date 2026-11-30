-- Avisos de reunião: 1 h, 30 min e 5 min antes, e na hora (30/11/2026).
--
-- Pedido da Rayssa: "gostaria que minhas notificações das reuniões me
-- avisassem sempre 30 min e 1 hr antes da reunião, e faltando 5 min e no
-- horário também". Antes era um aviso só, 30 min antes.
--
-- Vale para a reunião da agenda da Mimu (agendamentos) e para o compromisso
-- COM HORA que chega do Orquestra (posto_pendencias.avisar_antes). Tarefa sem
-- hora segue com o lembrete único de sempre.
--
-- A TRAVA CONTRA REPETIR: cada linha guarda os marcos já avisados
-- (avisos_enviados). A função lê os marcos vencidos e só grava se a lista
-- ainda for a mesma que leu; duas execuções sobrepostas não avisam duas vezes.
-- Se vários marcos venceram juntos (reunião marcada em cima da hora, servidor
-- fora do ar), sai um aviso só, o mais próximo, e os outros ficam marcados.

alter table public.agendamentos
  add column if not exists avisos_enviados smallint[] not null default '{}';

alter table public.posto_pendencias
  add column if not exists avisos_enviados smallint[] not null default '{}',
  add column if not exists avisar_antes boolean not null default false;

-- Compromissos do Orquestra que já estão aqui: com hora é tudo que não caiu
-- no horário padrão de "sem hora" (08:00).
update public.posto_pendencias
   set avisar_antes = true
 where origem = 'orquestra'
   and lembrar_em is not null
   and to_char(lembrar_em at time zone 'America/Sao_Paulo', 'HH24:MI') <> '08:00';

-- O que já foi avisado pelo jeito antigo não avisa de novo.
update public.agendamentos
   set avisos_enviados = '{60,30}'
 where lembrete_enviado_em is not null;
update public.posto_pendencias
   set avisos_enviados = '{60,30,5,0}'
 where lembrete_enviado_em is not null;

create or replace function public.reunioes_para_avisar(p_empresas uuid[])
returns table (
  origem text,
  id uuid,
  empresa_id uuid,
  titulo text,
  quando timestamptz,
  cliente_id uuid,
  minutos int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_marcos smallint[] := '{60,30,5,0}';
begin
  return query
  with cand as (
    select a.id,
           a.avisos_enviados as velho,
           array(select m from unnest(v_marcos) m
                  where a.data_hora - make_interval(mins => m) <= now()) as vencidos
      from agendamentos a
     where a.empresa_id = any(p_empresas)
       and a.status::text <> 'nao_compareceu'
       and a.revertida_em is null
       and a.data_hora > now() - interval '10 minutes'
       and a.data_hora <= now() + interval '61 minutes'
  ), marcados as (
    update agendamentos a
       set avisos_enviados = array(select distinct x from unnest(c.velho || c.vencidos) x order by x),
           lembrete_enviado_em = coalesce(a.lembrete_enviado_em, now())
      from cand c
     where a.id = c.id
       and a.avisos_enviados = c.velho
       and exists (select 1 from unnest(c.vencidos) m where not m = any(c.velho))
    returning a.id, a.empresa_id, a.titulo, a.data_hora, a.carteira_cliente_id
  )
  select 'agendamento'::text, m.id, m.empresa_id, m.titulo, m.data_hora, m.carteira_cliente_id,
         greatest(0, ceil(extract(epoch from (m.data_hora - now())) / 60))::int
    from marcados m;

  return query
  with cand as (
    select p.id,
           p.avisos_enviados as velho,
           array(select m from unnest(v_marcos) m
                  where p.lembrar_em - make_interval(mins => m) <= now()) as vencidos
      from posto_pendencias p
     where p.empresa_id = any(p_empresas)
       and p.avisar_antes
       and p.status = 'aberta'
       and p.lembrar_em > now() - interval '10 minutes'
       and p.lembrar_em <= now() + interval '61 minutes'
  ), marcados as (
    update posto_pendencias p
       set avisos_enviados = array(select distinct x from unnest(c.velho || c.vencidos) x order by x),
           lembrete_enviado_em = case when 0 = any(c.vencidos) then coalesce(p.lembrete_enviado_em, now())
                                      else p.lembrete_enviado_em end
      from cand c
     where p.id = c.id
       and p.avisos_enviados = c.velho
       and exists (select 1 from unnest(c.vencidos) m where not m = any(c.velho))
    returning p.id, p.empresa_id, p.titulo, p.lembrar_em, p.cliente_id
  )
  select 'tarefa'::text, m.id, m.empresa_id, m.titulo, m.lembrar_em, m.cliente_id,
         greatest(0, ceil(extract(epoch from (m.lembrar_em - now())) / 60))::int
    from marcados m;
end;
$$;

-- Só o servidor (chave de serviço) chama.
revoke all on function public.reunioes_para_avisar(uuid[]) from public, anon, authenticated;
grant execute on function public.reunioes_para_avisar(uuid[]) to service_role;
