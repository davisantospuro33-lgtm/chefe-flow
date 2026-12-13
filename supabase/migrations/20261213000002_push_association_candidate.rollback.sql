-- Rollback da candidata de associação push (ORDEM 16 §5).
-- Remove FK, índice e colunas de associação. Inscrições legadas
-- (endpoint/chaves/client_name) não são tocadas.
-- NÃO executar sem a mesma autorização da aplicação.

alter table public.chefe_push_subscriptions
  drop constraint if exists chefe_push_subscriptions_professional_fk;

drop index if exists public.chefe_push_subscriptions_professional_idx;

alter table public.chefe_push_subscriptions
  drop column if exists professional_id;
alter table public.chefe_push_subscriptions
  drop column if exists user_id;
alter table public.chefe_push_subscriptions
  drop column if exists device_label;
alter table public.chefe_push_subscriptions
  drop column if exists updated_at;
