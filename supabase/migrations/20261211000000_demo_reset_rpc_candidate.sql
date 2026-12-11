-- ============================================================================
-- CANDIDATE MIGRATION — NÃO APLICADA. NÃO EXECUTAR SEM AUTORIZAÇÃO EXPRESSA.
-- ORDEM 13 (§3): RPC transacional do reset da demo.
--
-- Dependências (ordem de aplicação):
--   1. Backup recuperável confirmado (docs/BACKUP_AUDIT.md).
--   2. Migração de identidade aplicada (20261209000000_identity_foundation.sql).
--   3. Tabelas chefe_state, chefe_status_salao e chefe_queue existentes
--      (migrations legadas, já aplicadas no remoto — ORDEM 06).
--   4. Autorização expressa do dono para esta migration.
--
-- O que faz: `public.chefe_demo_reset()` executa as três operações do
-- reset da demo em UMA ÚNICA transação (uma chamada RPC = uma transação):
--   1. zera chefe_state (stage, extra_minutes, presencial_count) — id 1;
--   2. zera chefe_status_salao (pessoas_no_salao) — id 1 (upsert);
--   3. apaga chefe_queue exceto o sentinela zero-UUID.
-- Se qualquer passo falhar, a transação inteira reverte (atomicidade).
-- A função é idempotente: chamar duas vezes seguidas retorna ok nas duas.
--
-- Segurança:
--   - Sem parâmetros (nenhuma superfície de injeção, nenhum SQL dinâmico).
--   - SECURITY DEFINER, dono postgres, search_path vazio (''), todas as
--     referências qualificadas (public.).
--   - EXECUTE concedido SOMENTE a service_role (revogado de public):
--     anon/authenticated NÃO podem chamá-la via PostgREST.
--   - O servidor chama via supabaseAdmin (service_role) em
--     src/lib/demo-reset.functions.ts, que usa o RPC quando ele existe e
--     cai para o caminho sequencial fail-fast quando não existe.
--
-- Rollback: DROP FUNCTION public.chefe_demo_reset();
--   (a server fn volta a usar só o caminho sequencial; nenhum dado é
--   alterado pelo rollback em si).
-- ============================================================================

create or replace function public.chefe_demo_reset()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state integer;
  v_status integer;
  v_queue integer;
begin
  update public.chefe_state
    set stage = 0, extra_minutes = 0, presencial_count = 0
    where id = 1;
  GET DIAGNOSTICS v_state = ROW_COUNT;

  insert into public.chefe_status_salao (id, pessoas_no_salao)
    values (1, 0)
    on conflict (id) do update set pessoas_no_salao = 0;
  GET DIAGNOSTICS v_status = ROW_COUNT;

  delete from public.chefe_queue
    where id <> '00000000-0000-0000-0000-000000000000'::uuid;
  GET DIAGNOSTICS v_queue = ROW_COUNT;

  return jsonb_build_object(
    'ok', true,
    'state', v_state,
    'status', v_status,
    'queue', v_queue
  );
end;
$$;

revoke all on function public.chefe_demo_reset() from public;
grant execute on function public.chefe_demo_reset() to service_role;
