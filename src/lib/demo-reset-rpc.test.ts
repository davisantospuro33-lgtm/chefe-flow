// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Prova local (PGlite) do RPC transacional do reset — ORDEM 13 (§3).
 * Migration candidata 20261211000000_demo_reset_rpc_candidate.sql.
 * Prova a SEMÂNTICA (transação, idempotência, concorrência, grants);
 * NÃO prova a aplicação remota (a migration não foi aplicada).
 */
describe("chefe_demo_reset — RPC transacional (ORDEM 13 §3)", { timeout: 120000 }, () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.query(`create role anon nologin`);
    await db.query(`create role authenticated nologin`);
    await db.query(`create role service_role nologin`);
    await db.exec(`
      create table public.chefe_state (
        id integer primary key,
        stage integer not null default 0,
        extra_minutes integer not null default 0,
        presencial_count integer not null default 0
      );
      create table public.chefe_status_salao (
        id integer primary key,
        pessoas_no_salao integer not null default 0
      );
      create table public.chefe_queue (
        id uuid primary key
      );
    `);
    const sql = readFileSync(
      resolve(__dirname, "../../supabase/migrations/20261211000000_demo_reset_rpc_candidate.sql"),
      "utf-8",
    );
    await db.exec(sql);
  }, 120000);

  afterAll(async () => {
    await db?.close();
  }, 30000);

  async function seed() {
    await db.query(`delete from public.chefe_queue`);
    await db.query(`delete from public.chefe_status_salao`);
    await db.query(`delete from public.chefe_state`);
    await db.query(`insert into public.chefe_state values (1, 2, 10, 3)`);
    await db.query(`insert into public.chefe_status_salao values (1, 2)`);
    await db.query(
      `insert into public.chefe_queue values
        ('11111111-1111-1111-1111-111111111111'),
        ('22222222-2222-2222-2222-222222222222'),
        ('00000000-0000-0000-0000-000000000000')`,
    );
  }

  it("sucesso: zera estado e status, apaga a fila exceto o sentinela, retorna contagens", async () => {
    await seed();
    const r = await db.query(`select public.chefe_demo_reset() as result`);
    const result = (
      r.rows[0] as { result: { ok: boolean; state: number; status: number; queue: number } }
    ).result;
    expect(result.ok).toBe(true);
    expect(result.state).toBe(1);
    expect(result.status).toBe(1);
    expect(result.queue).toBe(2);
    const state = await db.query(`select * from public.chefe_state where id = 1`);
    expect(state.rows[0]).toEqual({ id: 1, stage: 0, extra_minutes: 0, presencial_count: 0 });
    const queue = await db.query(`select id from public.chefe_queue`);
    expect(queue.rows).toHaveLength(1);
    expect((queue.rows[0] as { id: string }).id).toBe("00000000-0000-0000-0000-000000000000");
  });

  it("atomicidade: falha no passo destrutivo reverte estado e status", async () => {
    await seed();
    await db.exec(`
      create or replace function public.fail_queue_delete()
      returns trigger language plpgsql as $$
      begin raise exception 'falha injetada no delete da fila'; end $$;
      create trigger trg_fail_queue_delete
        before delete on public.chefe_queue
        for each row execute function public.fail_queue_delete();
    `);
    await expect(db.query(`select public.chefe_demo_reset()`)).rejects.toThrow("falha injetada");
    // Rollback provado: o estado NÃO foi zerado.
    const state = await db.query(`select stage from public.chefe_state where id = 1`);
    expect((state.rows[0] as { stage: number }).stage).toBe(2);
    const queue = await db.query(`select count(*)::int as n from public.chefe_queue`);
    expect((queue.rows[0] as { n: number }).n).toBe(3);
    await db.query(`drop trigger trg_fail_queue_delete on public.chefe_queue`);
    await db.query(`drop function public.fail_queue_delete()`);
  });

  it("idempotência: segunda chamada após sucesso retorna ok", async () => {
    await seed();
    const first = await db.query(`select public.chefe_demo_reset() as r`);
    const second = await db.query(`select public.chefe_demo_reset() as r`);
    expect((first.rows[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    expect((second.rows[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    expect((second.rows[0] as { r: { queue: number } }).r.queue).toBe(0);
  });

  it("concorrência: duas chamadas simultâneas retornam ok e o estado final é consistente", async () => {
    await seed();
    const [a, b] = await Promise.all([
      db.query(`select public.chefe_demo_reset() as r`),
      db.query(`select public.chefe_demo_reset() as r`),
    ]);
    expect((a.rows[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    expect((b.rows[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    const state = await db.query(`select stage from public.chefe_state where id = 1`);
    expect((state.rows[0] as { stage: number }).stage).toBe(0);
    const queue = await db.query(`select count(*)::int as n from public.chefe_queue`);
    expect((queue.rows[0] as { n: number }).n).toBe(1);
  });

  it("grants: só service_role (e postgres) executam; anon e authenticated não", async () => {
    const r = await db.query(`
      select
        has_function_privilege('anon', 'public.chefe_demo_reset()', 'EXECUTE') as anon_exec,
        has_function_privilege('authenticated', 'public.chefe_demo_reset()', 'EXECUTE') as auth_exec,
        has_function_privilege('service_role', 'public.chefe_demo_reset()', 'EXECUTE') as sr_exec
    `);
    expect(r.rows[0] as { anon_exec: boolean; auth_exec: boolean; sr_exec: boolean }).toEqual({
      anon_exec: false,
      auth_exec: false,
      sr_exec: true,
    });
  });

  it("segurança: SECURITY DEFINER com search_path vazio", async () => {
    const r = await db.query(`
      select prosecdef, proconfig from pg_proc
      where proname = 'chefe_demo_reset' and pronamespace = 'public'::regnamespace
    `);
    const row = r.rows[0] as { prosecdef: boolean; proconfig: string[] };
    expect(row.prosecdef).toBe(true);
    const config = row.proconfig.join(" ");
    expect(config).toContain('search_path=""');
    expect(config).not.toContain("search_path=public");
  });
});
