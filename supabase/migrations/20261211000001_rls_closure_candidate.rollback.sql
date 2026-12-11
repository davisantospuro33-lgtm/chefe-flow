-- ============================================================================
-- ROLLBACK da migration candidata 20261211000001_rls_closure_candidate.sql
-- ORDEM 13 (§7). NÃO é uma migration — é um script de reversão manual.
-- Só executar com backup confirmado + autorização expressa, e somente se
-- a migration candidata tiver sido aplicada.
--
-- O que restaura:
--   - as policies abertas originais (USING (true)) nas 12 tabelas;
--   - as policies abertas de storage.objects para o bucket chefe-media;
--   - os grants TRUNCATE/TRIGGER/REFERENCES removidos.
-- O que NÃO restaura:
--   - o RPC chefe_admin_exec_sql (precisa ser recriado a partir do
--     histórico do repositório, se realmente necessário);
--   - o backfill de professional_id (as linhas já teriam dono; com as
--     policies abertas elas voltam a ser lidas por todos, como antes);
--   - a tabela admin_audit_log é APAGADA (com seu conteúdo).
--   - as colunas professional_id e os índices são MANTIDOS (inofensivos
--     com as policies abertas; removê-los exigiria outro passo).
-- ============================================================================

-- 1. Remove as policies restritivas e as views públicas.
drop view if exists public.chefe_profile_public;
drop view if exists public.chefe_agenda_public;
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('chefe_state','chefe_status_salao','chefe_profile','chefe_queue','chefe_agenda','chefe_pendentes','chefe_portfolio','chefe_stories','chefe_highlights','chefe_highlight_media','chefe_reviews','chefe_push_subscriptions')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'chefe_media%'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;

-- 2. Restaura as policies abertas originais (ORDEM 06: 48 policies, USING (true)).
--    (Os nomes exatos são os das migrations legadas; as policies de
--    storage.objects usam bucket_id = 'chefe-media'.)
create policy "public read state" on public.chefe_state for select using (true);
create policy "public write state" on public.chefe_state for insert with check (true);
create policy "public update state" on public.chefe_state for update using (true) with check (true);

create policy "salao_read_all" on public.chefe_status_salao for select using (true);
create policy "salao_insert_all" on public.chefe_status_salao for insert with check (true);
create policy "salao_update_all" on public.chefe_status_salao for update using (true) with check (true);

create policy "public read profile" on public.chefe_profile for select using (true);
create policy "public write profile" on public.chefe_profile for insert with check (true);
create policy "public update profile" on public.chefe_profile for update using (true) with check (true);

create policy "public read queue" on public.chefe_queue for select using (true);
create policy "public write queue" on public.chefe_queue for insert with check (true);
create policy "public update queue" on public.chefe_queue for update using (true) with check (true);
create policy "public delete queue" on public.chefe_queue for delete using (true);

create policy "public read agenda" on public.chefe_agenda for select using (true);
create policy "public write agenda" on public.chefe_agenda for insert with check (true);
create policy "public update agenda" on public.chefe_agenda for update using (true) with check (true);
create policy "public delete agenda" on public.chefe_agenda for delete using (true);

create policy "public read pendentes" on public.chefe_pendentes for select using (true);
create policy "public write pendentes" on public.chefe_pendentes for insert with check (true);
create policy "public update pendentes" on public.chefe_pendentes for update using (true) with check (true);
create policy "public delete pendentes" on public.chefe_pendentes for delete using (true);

create policy "public read portfolio" on public.chefe_portfolio for select using (true);
create policy "public write portfolio" on public.chefe_portfolio for insert with check (true);
create policy "public update portfolio" on public.chefe_portfolio for update using (true) with check (true);
create policy "public delete portfolio" on public.chefe_portfolio for delete using (true);

create policy "public read stories" on public.chefe_stories for select using (true);
create policy "public write stories" on public.chefe_stories for insert with check (true);
create policy "public update stories" on public.chefe_stories for update using (true) with check (true);
create policy "public delete stories" on public.chefe_stories for delete using (true);

create policy "public read highlights" on public.chefe_highlights for select using (true);
create policy "public write highlights" on public.chefe_highlights for insert with check (true);
create policy "public update highlights" on public.chefe_highlights for update using (true) with check (true);
create policy "public delete highlights" on public.chefe_highlights for delete using (true);

create policy "Public read highlight media" on public.chefe_highlight_media for select using (true);
create policy "Public insert highlight media" on public.chefe_highlight_media for insert with check (true);
create policy "Public update highlight media" on public.chefe_highlight_media for update using (true) with check (true);
create policy "Public delete highlight media" on public.chefe_highlight_media for delete using (true);

create policy "public read reviews" on public.chefe_reviews for select using (true);
create policy "public write reviews" on public.chefe_reviews for insert with check (true);
create policy "public update reviews" on public.chefe_reviews for update using (true) with check (true);
create policy "public delete reviews" on public.chefe_reviews for delete using (true);

create policy "public read push" on public.chefe_push_subscriptions for select using (true);
create policy "public insert push" on public.chefe_push_subscriptions for insert with check (true);
create policy "public delete push" on public.chefe_push_subscriptions for delete using (true);

create policy "chefe media public read" on storage.objects for select using (bucket_id = 'chefe-media');
create policy "chefe media public insert" on storage.objects for insert with check (bucket_id = 'chefe-media');
create policy "chefe media public update" on storage.objects for update using (bucket_id = 'chefe-media') with check (bucket_id = 'chefe-media');
create policy "chefe media public delete" on storage.objects for delete using (bucket_id = 'chefe-media');

-- 3. Restaura os grants removidos (estado anterior: ORDEM 06).
--    ATENÇÃO (ORDEM 14 §6): a candidata também faz `revoke all ... from
--    anon` em chefe_profile e chefe_agenda (linhas 253–254) — sem as duas
--    linhas abaixo o rollback deixaria anon sem SELECT/INSERT/UPDATE em
--    profile e sem nenhum privilégio em agenda (rollback PARCIAL).
grant select, insert, update, delete on public.chefe_profile to anon;
grant select, insert, update, delete on public.chefe_agenda to anon;
grant truncate, trigger, references on public.chefe_state to anon, authenticated;
grant truncate, trigger, references on public.chefe_status_salao to anon, authenticated;
grant truncate, trigger, references on public.chefe_profile to anon, authenticated;
grant truncate, trigger, references on public.chefe_queue to anon, authenticated;
grant truncate, trigger, references on public.chefe_agenda to anon, authenticated;
grant truncate, trigger, references on public.chefe_pendentes to anon, authenticated;
grant truncate, trigger, references on public.chefe_portfolio to anon, authenticated;
grant truncate, trigger, references on public.chefe_stories to anon, authenticated;
grant truncate, trigger, references on public.chefe_highlights to anon, authenticated;
grant truncate, trigger, references on public.chefe_highlight_media to anon, authenticated;
grant truncate, trigger, references on public.chefe_reviews to anon, authenticated;
grant truncate, trigger, references on public.chefe_push_subscriptions to anon, authenticated;

-- 4. Remove a tabela de auditoria (com seu conteúdo).
drop table if exists public.admin_audit_log;
