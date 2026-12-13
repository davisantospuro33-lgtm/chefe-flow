-- ==========================================================================
-- MIGRAÇÃO CANDIDATA — NÃO APLICAR sem ordem de implantação.
-- ORDEM 16 (§5) — associação segura de inscrições push.
--
-- Status: PREPARED_NOT_APPLIED. Pré-condições:
--   1. Backup recuperável confirmado (RECOVERY_NOT_CONFIRMED até aqui).
--   2. Autorização expressa do dono.
--   3. Sequência: aplicar com/depois da migration de identidade — a FK
--      para professionals só é criada se a tabela existir (guard).
--
-- Estado atual (auditado na ORDEM 16 §5): `subscribePush` é PÚBLICA por
-- desenho (Zod strict + rate limit, sem sessão). A inscrição guarda
-- endpoint + chaves + client_name — sem usuário, sem profissional, sem
-- dispositivo. O cliente NÃO escolhe associação: o schema strict
-- rejeita professional_id/user_id injetados. Nenhuma notificação é
-- enviada hoje (broadcastPush está bloqueada desde a ORDEM 13).
--
-- Desenho futuro: a associação é derivada NO SERVIDOR a partir do
-- contexto validado (membership do profissional / sessão do cliente),
-- nunca de identificador enviado pelo navegador:
-- - professional_id: profissional ao qual a inscrição pertence;
-- - user_id: usuário Auth dono do dispositivo (quando houver login);
-- - device_label: descrição do dispositivo (preenchida pelo servidor
--   ou pelo fluxo autenticado, não por payload público livre);
-- - updated_at: última renovação da inscrição.
-- Linhas legadas ficam com associação NULL até o fluxo autenticado
-- reivindicá-las — NULL nunca significa "de qualquer profissional".
-- ==========================================================================

alter table public.chefe_push_subscriptions
  add column if not exists professional_id uuid;
alter table public.chefe_push_subscriptions
  add column if not exists user_id uuid;
alter table public.chefe_push_subscriptions
  add column if not exists device_label text;
alter table public.chefe_push_subscriptions
  add column if not exists updated_at timestamptz not null default now();

create index if not exists chefe_push_subscriptions_professional_idx
  on public.chefe_push_subscriptions (professional_id)
  where professional_id is not null;

do $$
begin
  -- A candidata RLS (20261211000001) também adiciona professional_id com
  -- FK inline: se ela rodar antes, a FK já existe com outro nome. O
  -- guard procura QUALQUER FK sobre a coluna, não só o nome daqui —
  -- sem isso, as duas candidatas criariam FKs duplicadas.
  if to_regclass('public.professionals') is not null
     and not exists (
       select 1
         from pg_constraint c
         join pg_attribute a
           on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
        where c.conrelid = 'public.chefe_push_subscriptions'::regclass
          and c.contype = 'f'
          and a.attname = 'professional_id'
     ) then
    execute $sql$
      alter table public.chefe_push_subscriptions
        add constraint chefe_push_subscriptions_professional_fk
        foreign key (professional_id)
        references public.professionals(id) on delete cascade
    $sql$;
  end if;
end
$$;
