-- Rollback da candidata de integridade dos check-ins (ORDEM 16 §4).
-- Remove RPC, índices únicos e colunas de idempotência. O código volta
-- ao caminho sequencial com checagem prévia (degradação declarada).
-- NÃO executar sem a mesma autorização da aplicação.

drop function if exists public.chefe_queue_enqueue(text, text, uuid);

drop index if exists public.chefe_queue_phone_uidx;
drop index if exists public.chefe_agenda_phone_scheduled_uidx;
drop index if exists public.chefe_pendentes_encaixe_uidx;
drop index if exists public.chefe_queue_idempotency_key_uidx;
drop index if exists public.chefe_agenda_idempotency_key_uidx;
drop index if exists public.chefe_pendentes_idempotency_key_uidx;

alter table public.chefe_queue
  drop column if exists idempotency_key;
alter table public.chefe_agenda
  drop column if exists idempotency_key;
alter table public.chefe_pendentes
  drop column if exists idempotency_key;
