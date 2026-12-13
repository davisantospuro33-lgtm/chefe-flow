-- ==========================================================================
-- MIGRAÇÃO CANDIDATA — NÃO APLICAR sem ordem de implantação.
-- ORDEM 16 (§4) — idempotência e concorrência dos check-ins.
--
-- Status: PREPARED_NOT_APPLIED. Pré-condições:
--   1. Backup recuperável confirmado (RECOVERY_NOT_CONFIRMED até aqui).
--   2. Autorização expressa do dono.
--   3. Duplicados legados limpos (a candidata FALHA com mensagem clara
--      se existirem — nunca apaga nem funde dados sozinha).
--
-- Problema (ORDEM 13/14/15): a prevenção de duplicidade era checagem
-- prévia no código (select → insert) e a posição da fila era
-- max(position)+1 em duas operações. Duas chamadas concorrentes podiam
-- duplicar a entrada e receber a mesma posição. Prevenção de duplo
-- clique não é idempotência garantida no banco.
--
-- Desenho:
-- - `idempotency_key` (uuid, opcional) nas 3 tabelas de check-in, com
--   índice único parcial: reenvio com a mesma chave devolve a linha
--   existente, sem duplicar.
-- - Índices únicos parciais das chaves de negócio (telefone na fila;
--   telefone+horário na agenda; nome+referência no encaixe), só onde a
--   chave existe (telefone é opcional — sem telefone, sem dedup de
--   negócio; a chave de idempotência cobre o reenvio).
-- - RPC `chefe_queue_enqueue`: alocação transacional de posição com
--   advisory lock — serializa enfileiramentos concorrentes, replay por
--   idempotency_key e dedup por telefone dentro da mesma transação.
--   SECURITY DEFINER, search_path vazio, EXECUTE só para service_role.
-- ==========================================================================

-- ---------------------------------------------------------------------------
-- Colunas de idempotência
-- ---------------------------------------------------------------------------

alter table public.chefe_queue
  add column if not exists idempotency_key uuid;
alter table public.chefe_agenda
  add column if not exists idempotency_key uuid;
alter table public.chefe_pendentes
  add column if not exists idempotency_key uuid;

create unique index if not exists chefe_queue_idempotency_key_uidx
  on public.chefe_queue (idempotency_key)
  where idempotency_key is not null;
create unique index if not exists chefe_agenda_idempotency_key_uidx
  on public.chefe_agenda (idempotency_key)
  where idempotency_key is not null;
create unique index if not exists chefe_pendentes_idempotency_key_uidx
  on public.chefe_pendentes (idempotency_key)
  where idempotency_key is not null;

-- ---------------------------------------------------------------------------
-- Pré-checagem de duplicados legados (falha segura, sem tocar dados)
-- ---------------------------------------------------------------------------

do $$
declare
  v_dupes bigint;
begin
  select count(*) into v_dupes from (
    select phone from public.chefe_queue
     where phone is not null and btrim(phone) <> ''
     group by phone having count(*) > 1
  ) d;
  if v_dupes > 0 then
    raise exception 'chefe_queue: % telefone(s) duplicado(s) legado(s). Limpe os duplicados antes de aplicar a candidata ORDEM 16 §4.', v_dupes;
  end if;

  select count(*) into v_dupes from (
    select phone, scheduled_at from public.chefe_agenda
     where phone is not null and btrim(phone) <> ''
     group by phone, scheduled_at having count(*) > 1
  ) d;
  if v_dupes > 0 then
    raise exception 'chefe_agenda: % reserva(s) duplicada(s) legada(s) (telefone+horário). Limpe antes de aplicar a candidata ORDEM 16 §4.', v_dupes;
  end if;

  select count(*) into v_dupes from (
    select name, referencia from public.chefe_pendentes
     where perfil = 'encaixe'
     group by name, referencia having count(*) > 1
  ) d;
  if v_dupes > 0 then
    raise exception 'chefe_pendentes: % encaixe(s) duplicado(s) legado(s) (nome+referência). Limpe antes de aplicar a candidata ORDEM 16 §4.', v_dupes;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Unicidade das chaves de negócio (parcial: só onde a chave existe)
-- ---------------------------------------------------------------------------

create unique index if not exists chefe_queue_phone_uidx
  on public.chefe_queue (phone)
  where phone is not null and btrim(phone) <> '';

create unique index if not exists chefe_agenda_phone_scheduled_uidx
  on public.chefe_agenda (phone, scheduled_at)
  where phone is not null and btrim(phone) <> '';

create unique index if not exists chefe_pendentes_encaixe_uidx
  on public.chefe_pendentes (name, referencia)
  where perfil = 'encaixe';

-- ---------------------------------------------------------------------------
-- Alocação transacional de posição na fila
-- ---------------------------------------------------------------------------

create or replace function public.chefe_queue_enqueue(
  p_name text,
  p_phone text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.chefe_queue%rowtype;
  v_position integer;
begin
  -- Serializa enfileiramentos: posição e dedup são decididos dentro da
  -- mesma transação, sem corrida entre chamadas concorrentes.
  perform pg_advisory_xact_lock(hashtext('chefe_queue_enqueue'));

  -- Replay idempotente: mesma chave, mesma linha, sem duplicar.
  if p_idempotency_key is not null then
    select * into v_row
      from public.chefe_queue
     where idempotency_key = p_idempotency_key;
    if found then
      return to_jsonb(v_row);
    end if;
  end if;

  -- Dedup de negócio: o mesmo telefone não entra duas vezes.
  if p_phone is not null and btrim(p_phone) <> '' then
    if exists (select 1 from public.chefe_queue where phone = p_phone) then
      raise exception 'QUEUE_PHONE_DUPLICATE' using errcode = '23505';
    end if;
  end if;

  select coalesce(max(position), 0) + 1 into v_position
    from public.chefe_queue;

  insert into public.chefe_queue (name, phone, position, idempotency_key)
  values (p_name, p_phone, v_position, p_idempotency_key)
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.chefe_queue_enqueue(text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.chefe_queue_enqueue(text, text, uuid)
  to service_role;
