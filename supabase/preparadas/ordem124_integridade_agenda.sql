-- ORDEM 124: MIGRACAO REVISADA E PRONTA, NAO APLICADA.
-- Fora de supabase/migrations de proposito: nenhuma ferramenta aplica sozinha.
-- Aplicar somente em ambiente isolado, backup confirmado, autorizacao especifica.
-- Esquema real conferido: chefe_agenda.scheduled_at TIMESTAMPTZ, status TEXT
-- (default 'confirmado' -- corrigido abaixo), sem coluna de duracao.
begin;

-- 0) Pre-verificacao: conflitos historicos (rodar e resolver ANTES; sem delete)
-- select a.id,b.id,a.scheduled_at,b.scheduled_at,a.status,b.status
-- from public.chefe_agenda a join public.chefe_agenda b on a.id<b.id
--  and a.status in ('pendente','confirmado') and b.status in ('pendente','confirmado')
--  and a.scheduled_at < b.scheduled_at + interval '40 minutes'
--  and b.scheduled_at < a.scheduled_at + interval '40 minutes';

-- 1) Duracao por registro + default seguro de status
alter table public.chefe_agenda add column if not exists duracao_min int not null default 40;
alter table public.chefe_agenda alter column status set default 'pendente';
alter table public.chefe_agenda add constraint chefe_agenda_duracao_positiva check (duracao_min > 0);

-- 2) Ultima barreira: exclusao de sobreposicao p/ estados que ocupam capacidade.
--    Cobre insert, confirmacao (update de status), remarcar e mudar duracao.
create extension if not exists btree_gist;
alter table public.chefe_agenda add constraint chefe_agenda_sem_sobreposicao
  exclude using gist (
    tstzrange(scheduled_at, scheduled_at + make_interval(mins => duracao_min)) with &&
  ) where (status in ('pendente','confirmado'));

-- 3) RPC transacional com resultado estruturado (criacao de solicitacao)
create or replace function public.criar_solicitacao_agenda(
  p_name text, p_phone text, p_scheduled_at timestamptz, p_duracao_min int default 40
) returns jsonb language plpgsql as $$
declare v_id uuid;
begin
  if p_name is null or length(trim(p_name)) = 0 or p_scheduled_at is null or p_duracao_min <= 0 then
    return jsonb_build_object('resultado','falha_persistencia','motivo','dados invalidos');
  end if;
  insert into public.chefe_agenda(name, phone, scheduled_at, duracao_min, status)
  values (p_name, p_phone, p_scheduled_at, p_duracao_min, 'pendente')
  returning id into v_id;
  return jsonb_build_object('resultado','sucesso','id',v_id,'status','pendente');
exception
  when exclusion_violation then
    return jsonb_build_object('resultado','conflito_horario');
  when others then
    return jsonb_build_object('resultado','falha_persistencia','motivo',sqlerrm);
end $$;

commit;
-- ROLLBACK (reversao completa):
-- begin;
-- drop function if exists public.criar_solicitacao_agenda(text,text,timestamptz,int);
-- alter table public.chefe_agenda drop constraint if exists chefe_agenda_sem_sobreposicao;
-- alter table public.chefe_agenda drop constraint if exists chefe_agenda_duracao_positiva;
-- alter table public.chefe_agenda alter column status set default 'confirmado';
-- alter table public.chefe_agenda drop column if exists duracao_min;
-- commit;
