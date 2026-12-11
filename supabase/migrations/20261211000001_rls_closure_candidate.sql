-- ============================================================================
-- CANDIDATE MIGRATION — NÃO APLICADA. NÃO EXECUTAR SEM AUTORIZAÇÃO EXPRESSA.
-- ORDEM 13 (§7): fechamento de RLS das 12 tabelas chefe_* + Storage.
--
-- Dependências (TODAS obrigatórias, nesta ordem):
--   1. Backup recuperável confirmado (docs/BACKUP_AUDIT.md).
--   2. Migração de identidade aplicada
--      (20261209000000_identity_foundation.sql — tabelas professionals,
--      professional_members, organizations, profiles + helpers
--      is_professional_member / is_professional_manager).
--   3. Primeiro profissional criado e vinculado (docs/FIRST_PROFESSIONAL.md).
--   4. TODAS as escritas do store migradas para server functions
--      (docs/DIRECT_WRITES_INVENTORY.md — as 7 da ORDEM 13 + as PREPARADO).
--      Até lá, o painel legado escreve direto com a chave anônima e
--      fechar o RLS quebraria o painel.
--   5. Uploads por URL assinada (caminho <professional_id>/<arquivo>).
--   6. Autorização expressa do dono para esta migration.
--
-- O que faz:
--   a. Adiciona `professional_id` às 12 tabelas + índices.
--   b. Backfill: SÓ se existir exatamente UM profissional, as linhas
--      legadas (professional_id NULL) recebem esse profissional. Com
--      zero ou mais de um profissional, nada é atribuído (linhas NULL
--      ficam invisíveis — default seguro, nunca adivinha o dono).
--   c. Remove TODAS as policies abertas atuais (loop dinâmico sobre
--      pg_policies — os nomes exatos não são assumidos).
--   d. Cria policies restritivas (ver docs/RLS_CLOSURE_PLAN.md):
--        - público (anon/authenticated): SELECT só de dados de
--          profissionais PUBLICADOS; agenda e perfil só via views
--          públicas (sem nome/telefone); pendentes e inscrições de
--          push nunca públicos;
--        - membros: todas as operações só no próprio profissional
--          (helper SECURITY DEFINER);
--        - service_role contorna o RLS (server functions).
--   e. Revoga TRUNCATE/TRIGGER/REFERENCES de anon/authenticated.
--   f. Cria a tabela `admin_audit_log` (trilha server-side, §10).
--   g. Remove o RPC `chefe_admin_exec_sql` (§8).
--
-- O que NÃO faz: não apaga dados; não altera a aplicação; não cria
-- usuários; não escolhe o primeiro profissional.
--
-- Rollback: supabase/migrations/20261211000001_rls_closure_candidate.rollback.sql
--   (restaura as policies abertas, remove as restritivas e a tabela de
--   auditoria; NÃO restaura o RPC removido — ele precisaria ser recriado
--   a partir do histórico; NÃO desfaz o backfill — as linhas já teriam
--   dono e voltariam a ser lidas por todos, como antes).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- a. Colunas de propriedade + índices
-- ---------------------------------------------------------------------------
alter table public.chefe_state add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_status_salao add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_profile add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_queue add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_agenda add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_pendentes add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_portfolio add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_stories add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_highlights add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_highlight_media add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_reviews add column if not exists professional_id uuid references public.professionals(id);
alter table public.chefe_push_subscriptions add column if not exists professional_id uuid references public.professionals(id);

create index if not exists idx_chefe_state_professional_id on public.chefe_state (professional_id);
create index if not exists idx_chefe_status_salao_professional_id on public.chefe_status_salao (professional_id);
create index if not exists idx_chefe_profile_professional_id on public.chefe_profile (professional_id);
create index if not exists idx_chefe_queue_professional_id on public.chefe_queue (professional_id);
create index if not exists idx_chefe_agenda_professional_id on public.chefe_agenda (professional_id);
create index if not exists idx_chefe_pendentes_professional_id on public.chefe_pendentes (professional_id);
create index if not exists idx_chefe_portfolio_professional_id on public.chefe_portfolio (professional_id);
create index if not exists idx_chefe_stories_professional_id on public.chefe_stories (professional_id);
create index if not exists idx_chefe_highlights_professional_id on public.chefe_highlights (professional_id);
create index if not exists idx_chefe_highlight_media_professional_id on public.chefe_highlight_media (professional_id);
create index if not exists idx_chefe_reviews_professional_id on public.chefe_reviews (professional_id);
create index if not exists idx_chefe_push_subscriptions_professional_id on public.chefe_push_subscriptions (professional_id);

-- ---------------------------------------------------------------------------
-- b. Backfill guardado (só com exatamente um profissional)
-- ---------------------------------------------------------------------------
do $$
declare
  v_count integer;
  v_only uuid;
begin
  select count(*) into v_count from public.professionals;
  if v_count = 1 then
    select id into v_only from public.professionals limit 1;
    update public.chefe_state set professional_id = v_only where professional_id is null;
    update public.chefe_status_salao set professional_id = v_only where professional_id is null;
    update public.chefe_profile set professional_id = v_only where professional_id is null;
    update public.chefe_queue set professional_id = v_only where professional_id is null;
    update public.chefe_agenda set professional_id = v_only where professional_id is null;
    update public.chefe_pendentes set professional_id = v_only where professional_id is null;
    update public.chefe_portfolio set professional_id = v_only where professional_id is null;
    update public.chefe_stories set professional_id = v_only where professional_id is null;
    update public.chefe_highlights set professional_id = v_only where professional_id is null;
    update public.chefe_highlight_media set professional_id = v_only where professional_id is null;
    update public.chefe_reviews set professional_id = v_only where professional_id is null;
    update public.chefe_push_subscriptions set professional_id = v_only where professional_id is null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- c. Remove TODAS as policies atuais das 12 tabelas + storage.objects
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('chefe_state','chefe_status_salao','chefe_profile','chefe_queue','chefe_agenda','chefe_pendentes','chefe_portfolio','chefe_stories','chefe_highlights','chefe_highlight_media','chefe_reviews','chefe_push_subscriptions')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'chefe%'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- d. Policies restritivas
--    Público = dados de profissionais PUBLICADOS (vitrine).
--    Membros = só o próprio profissional (helper SECURITY DEFINER).
--    Linhas com professional_id NULL são invisíveis para todos (exceto
--    service_role), por desenho.
-- ---------------------------------------------------------------------------

-- chefe_state / chefe_status_salao: status público da vitrine.
create policy chefe_state_public_read on public.chefe_state
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_state.professional_id));
create policy chefe_state_member_all on public.chefe_state
  for all to authenticated
  using (public.is_professional_member(chefe_state.professional_id))
  with check (public.is_professional_member(chefe_state.professional_id));

create policy chefe_status_salao_public_read on public.chefe_status_salao
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_status_salao.professional_id));
create policy chefe_status_salao_member_all on public.chefe_status_salao
  for all to authenticated
  using (public.is_professional_member(chefe_status_salao.professional_id))
  with check (public.is_professional_member(chefe_status_salao.professional_id));

-- chefe_profile: NENHUM select direto para anon; só via view pública.
create policy chefe_profile_member_all on public.chefe_profile
  for all to authenticated
  using (public.is_professional_member(chefe_profile.professional_id))
  with check (public.is_professional_member(chefe_profile.professional_id));

-- chefe_queue: fila pública (nomes são exibidos na vitrine por desenho).
create policy chefe_queue_public_read on public.chefe_queue
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_queue.professional_id));
create policy chefe_queue_member_all on public.chefe_queue
  for all to authenticated
  using (public.is_professional_member(chefe_queue.professional_id))
  with check (public.is_professional_member(chefe_queue.professional_id));

-- chefe_agenda: NENHUM select direto para anon; só via view pública
-- (horário + status, sem nome/telefone).
create policy chefe_agenda_member_all on public.chefe_agenda
  for all to authenticated
  using (public.is_professional_member(chefe_agenda.professional_id))
  with check (public.is_professional_member(chefe_agenda.professional_id));

-- chefe_pendentes: privado (solicitações com nome/telefone).
create policy chefe_pendentes_member_all on public.chefe_pendentes
  for all to authenticated
  using (public.is_professional_member(chefe_pendentes.professional_id))
  with check (public.is_professional_member(chefe_pendentes.professional_id));

-- Portfólio, stories, highlights, mídias e avaliações: vitrine pública.
create policy chefe_portfolio_public_read on public.chefe_portfolio
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_portfolio.professional_id));
create policy chefe_portfolio_member_all on public.chefe_portfolio
  for all to authenticated
  using (public.is_professional_member(chefe_portfolio.professional_id))
  with check (public.is_professional_member(chefe_portfolio.professional_id));

create policy chefe_stories_public_read on public.chefe_stories
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_stories.professional_id));
create policy chefe_stories_member_all on public.chefe_stories
  for all to authenticated
  using (public.is_professional_member(chefe_stories.professional_id))
  with check (public.is_professional_member(chefe_stories.professional_id));

create policy chefe_highlights_public_read on public.chefe_highlights
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_highlights.professional_id));
create policy chefe_highlights_member_all on public.chefe_highlights
  for all to authenticated
  using (public.is_professional_member(chefe_highlights.professional_id))
  with check (public.is_professional_member(chefe_highlights.professional_id));

create policy chefe_highlight_media_public_read on public.chefe_highlight_media
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_highlight_media.professional_id));
create policy chefe_highlight_media_member_all on public.chefe_highlight_media
  for all to authenticated
  using (public.is_professional_member(chefe_highlight_media.professional_id))
  with check (public.is_professional_member(chefe_highlight_media.professional_id));

create policy chefe_reviews_public_read on public.chefe_reviews
  for select to anon, authenticated
  using (exists (select 1 from public.professionals_public p where p.id = chefe_reviews.professional_id));
create policy chefe_reviews_member_all on public.chefe_reviews
  for all to authenticated
  using (public.is_professional_member(chefe_reviews.professional_id))
  with check (public.is_professional_member(chefe_reviews.professional_id));

-- chefe_push_subscriptions: inscrição pública (o cliente inscreve o
-- próprio dispositivo no profissional que está visitando); leitura e
-- exclusão só para membros do profissional.
create policy chefe_push_subscriptions_public_insert on public.chefe_push_subscriptions
  for insert to anon, authenticated
  with check (
    professional_id is not null
    and exists (select 1 from public.professionals_public p where p.id = chefe_push_subscriptions.professional_id)
  );
create policy chefe_push_subscriptions_member_all on public.chefe_push_subscriptions
  for all to authenticated
  using (public.is_professional_member(chefe_push_subscriptions.professional_id))
  with check (public.is_professional_member(chefe_push_subscriptions.professional_id));

-- Views públicas (sem dados privados; security_invoker=false).
create or replace view public.chefe_profile_public
  with (security_invoker = false) as
  select pr.id, pr.username, pr.bio, pr.avatar_url, pr.service_price,
         pr.service_duration_min, pr.rating, pr.cuts_count, pr.ai_greeting
  from public.chefe_profile pr
  join public.professionals p on p.id = pr.professional_id
  where p.is_published;

create or replace view public.chefe_agenda_public
  with (security_invoker = false) as
  select ag.id, ag.scheduled_at, ag.status
  from public.chefe_agenda ag
  join public.professionals p on p.id = ag.professional_id
  where p.is_published;

grant select on public.chefe_profile_public to anon, authenticated;
grant select on public.chefe_agenda_public to anon, authenticated;
revoke all on public.chefe_profile from anon;
revoke all on public.chefe_agenda from anon;

-- ---------------------------------------------------------------------------
-- Storage (bucket chefe-media) — caminho <professional_id>/<arquivo>.
-- Leitura pública só de profissionais publicados; escrita só de membros
-- no próprio diretório. Requer o fluxo de upload por URL assinada.
-- ---------------------------------------------------------------------------
create policy chefe_media_public_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'chefe-media'
    and exists (
      select 1 from public.professionals_public p
      where p.id::text = (storage.foldername(name))[1]
    )
  );

create policy chefe_media_member_write on storage.objects
  for all to authenticated
  using (
    bucket_id = 'chefe-media'
    and case
      when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_professional_member(((storage.foldername(name))[1])::uuid)
      else false
    end
  )
  with check (
    bucket_id = 'chefe-media'
    and case
      when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_professional_member(((storage.foldername(name))[1])::uuid)
      else false
    end
  );

-- ---------------------------------------------------------------------------
-- e. Grants: remove permissões excessivas (TRUNCATE/TRIGGER/REFERENCES).
-- ---------------------------------------------------------------------------
revoke truncate, trigger, references on public.chefe_state from anon, authenticated;
revoke truncate, trigger, references on public.chefe_status_salao from anon, authenticated;
revoke truncate, trigger, references on public.chefe_profile from anon, authenticated;
revoke truncate, trigger, references on public.chefe_queue from anon, authenticated;
revoke truncate, trigger, references on public.chefe_agenda from anon, authenticated;
revoke truncate, trigger, references on public.chefe_pendentes from anon, authenticated;
revoke truncate, trigger, references on public.chefe_portfolio from anon, authenticated;
revoke truncate, trigger, references on public.chefe_stories from anon, authenticated;
revoke truncate, trigger, references on public.chefe_highlights from anon, authenticated;
revoke truncate, trigger, references on public.chefe_highlight_media from anon, authenticated;
revoke truncate, trigger, references on public.chefe_reviews from anon, authenticated;
revoke truncate, trigger, references on public.chefe_push_subscriptions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- f. Tabela de auditoria server-side (ORDEM 12 §8 / ORDEM 13 §10).
--    RLS ligado, sem policies para anon/authenticated (só service_role
--    escreve/lê — o servidor). Hash encadeado: colunas presentes, ainda
--    não preenchidas pelo escritor (próxima evolução).
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  actor_type text not null,
  action text not null,
  resource_type text,
  resource_id text,
  occurred_at timestamptz not null default now(),
  result text not null check (result in ('ok', 'denied', 'attempt')),
  detail text,
  correlation_id text,
  context jsonb,
  prev_hash text,
  entry_hash text
);
alter table public.admin_audit_log enable row level security;
create index if not exists idx_admin_audit_log_actor on public.admin_audit_log (actor_id, occurred_at);

-- ---------------------------------------------------------------------------
-- g. Remoção do RPC administrativo (ORDEM 13 §8).
-- ---------------------------------------------------------------------------
drop function if exists public.chefe_admin_exec_sql(text);
