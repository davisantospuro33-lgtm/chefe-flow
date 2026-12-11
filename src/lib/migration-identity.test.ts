// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Teste da migração de identidade (ORDEM 10, §7) com PGlite (Postgres real
 * em WASM, em memória). A migração NÃO é aplicada no banco remoto: este
 * teste executa o arquivo SQL localmente, com stubs de `auth.users` e
 * `auth.uid()`, e prova as políticas com papéis `anon` / `authenticated`.
 *
 * Papéis de teste: A = dono do prof1; B = staff do prof1; C = outsider.
 */
const MIGRATION_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "supabase",
  "migrations",
  "20261209000000_identity_foundation.sql",
);

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_C = "33333333-3333-4333-8333-333333333333";
const PROF_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROF_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PROF_3 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ORG_X = "00000000-0000-4000-8000-000000000001";

let db: PGlite;

async function exec(sql: string) {
  await db.exec(sql);
}

/** Executa SQL como um papel, com auth.uid() = userId (ou nulo). */
async function asRole(
  role: "anon" | "authenticated",
  userId: string | null,
  sql: string,
): Promise<{ rows: Record<string, unknown>[] }> {
  await exec(`set role ${role};`);
  await exec(`select set_config('app.current_user_id', '${userId ?? ""}', false);`);
  try {
    return (await db.query(sql)) as { rows: Record<string, unknown>[] };
  } finally {
    await exec(`select set_config('app.current_user_id', '', false);`);
    await exec(`reset role;`);
  }
}

describe("migração de identidade (PGlite)", { timeout: 120000 }, () => {
  beforeAll(async () => {
    db = new PGlite();
    // Stubs do Supabase Auth: auth.users + auth.uid() lendo a sessão.
    await exec(`
      create schema if not exists auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('app.current_user_id', true), '')::uuid
      $$;
      create role anon;
      create role authenticated;
    `);
    const migration = readFileSync(MIGRATION_PATH, "utf8");
    await exec(migration);
    // Aplicar 2x prova idempotência (o doc exige).
    await exec(migration);

    // Seed como superusuário (ignora RLS).
    await exec(`
      insert into auth.users (id) values
        ('${USER_A}'), ('${USER_B}'), ('${USER_C}');
      insert into public.organizations (id, name) values ('${ORG_X}', 'Org X');
      insert into public.professionals
        (id, owner_id, organization_id, display_name, slug, is_published)
      values
        ('${PROF_1}', '${USER_A}', '${ORG_X}', 'Barbearia do João', 'barbearia-do-joao', true),
        ('${PROF_2}', '${USER_A}', null, 'Estúdio Secreto', 'estudio-secreto', false),
        ('${PROF_3}', '${USER_A}', null, 'Salão da Ana', 'salao-da-ana', true);
      insert into public.professional_members
        (professional_id, user_id, role)
      values
        ('${PROF_1}', '${USER_A}', 'owner'),
        ('${PROF_1}', '${USER_B}', 'staff');
    `);
  }, 120000);
  afterAll(async () => {
    await db.close();
  }, 30000);

  it("tabelas criadas com RLS habilitado", async () => {
    const { rows } = (await db.query(`
      select tablename, rowsecurity from pg_tables
      where schemaname = 'public'
        and tablename in ('profiles', 'organizations', 'professionals', 'professional_members')
      order by tablename;
    `)) as { rows: { tablename: string; rowsecurity: boolean }[] };
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.rowsecurity === true)).toBe(true);
  });

  it("view pública: só publicados e sem owner_id", async () => {
    const { rows } = await asRole(
      "anon",
      null,
      `select id, display_name, slug from public.professionals_public order by display_name;`,
    );
    expect(rows.map((r) => r.slug)).toEqual(["barbearia-do-joao", "salao-da-ana"]);
    const cols = await db.query(`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'professionals_public';
    `);
    const names = (cols.rows as { column_name: string }[]).map((c) => c.column_name);
    expect(names).not.toContain("owner_id");
    expect(names).toEqual(
      expect.arrayContaining(["id", "display_name", "slug", "city", "is_published"]),
    );
  });

  it("anon não lê a tabela professionals nem professional_members", async () => {
    await expect(asRole("anon", null, `select * from public.professionals;`)).rejects.toThrow(
      /permission denied/i,
    );
    await expect(
      asRole("anon", null, `select * from public.professional_members;`),
    ).rejects.toThrow(/permission denied/i);
  });

  it("outsider (C): vê só os próprios vínculos (nenhum) e só a view pública", async () => {
    const members = await asRole(
      "authenticated",
      USER_C,
      `select * from public.professional_members;`,
    );
    expect(members.rows).toHaveLength(0);
    const table = await asRole("authenticated", USER_C, `select * from public.professionals;`);
    expect(table.rows).toHaveLength(0);
    const view = await asRole(
      "authenticated",
      USER_C,
      `select slug from public.professionals_public order by slug;`,
    );
    expect(view.rows.map((r) => r.slug)).toEqual(["barbearia-do-joao", "salao-da-ana"]);
  });

  it("staff (B): vê só o próprio vínculo; não atualiza nem apaga o profissional", async () => {
    const members = await asRole(
      "authenticated",
      USER_B,
      `select user_id, role from public.professional_members;`,
    );
    expect(members.rows).toEqual([{ user_id: USER_B, role: "staff" }]);

    const updated = await asRole(
      "authenticated",
      USER_B,
      `update public.professionals set display_name = 'Hack' where id = '${PROF_1}' returning id;`,
    );
    expect(updated.rows).toHaveLength(0);

    const deleted = await asRole(
      "authenticated",
      USER_B,
      `delete from public.professionals where id = '${PROF_1}' returning id;`,
    );
    expect(deleted.rows).toHaveLength(0);
  });

  it("dono (A): vê os vínculos do profissional, atualiza e apaga (só ele)", async () => {
    const members = await asRole(
      "authenticated",
      USER_A,
      `select user_id, role from public.professional_members order by role;`,
    );
    expect(members.rows).toHaveLength(2);

    const updated = await asRole(
      "authenticated",
      USER_A,
      `update public.professionals set display_name = 'Barbearia do João 2' where id = '${PROF_1}' returning id;`,
    );
    expect(updated.rows).toHaveLength(1);

    const deleted = await asRole(
      "authenticated",
      USER_A,
      `delete from public.professionals where id = '${PROF_3}' returning id;`,
    );
    expect(deleted.rows).toHaveLength(1);
  });

  it("organização: membro lê, outsider não", async () => {
    const member = await asRole("authenticated", USER_A, `select name from public.organizations;`);
    expect(member.rows).toEqual([{ name: "Org X" }]);
    const outsider = await asRole(
      "authenticated",
      USER_C,
      `select name from public.organizations;`,
    );
    expect(outsider.rows).toHaveLength(0);
  });

  it("ninguém insere vínculo direto (só o servidor, via service-role)", async () => {
    await expect(
      asRole(
        "authenticated",
        USER_A,
        `insert into public.professional_members (professional_id, user_id, role)
         values ('${PROF_2}', '${USER_C}', 'staff');`,
      ),
    ).rejects.toThrow(/permission denied|violates row-level security/i);
  });

  it("helpers SECURITY DEFINER têm search_path restrito (vazio) e a view é security_invoker=false (ORDEM 11 §11.5/§11.6, ORDEM 12 §7)", async () => {
    const { rows } = (await db.query(`
      select proname, prosecdef, proconfig from pg_proc
      where proname in ('is_professional_member', 'is_professional_manager')
      order by proname;
    `)) as {
      rows: { proname: string; prosecdef: boolean; proconfig: string[] | null }[];
    };
    expect(rows).toHaveLength(2);
    for (const fn of rows) {
      expect(fn.prosecdef).toBe(true);
      const config = (fn.proconfig ?? []).join(" ");
      // ORDEM 12 §7: search_path vazio — todas as referências são
      // qualificadas (public./auth.), então nada resolve no schema public.
      expect(config).toContain("search_path=");
      expect(config).not.toContain("search_path=public");
    }
    const view = (await db.query(`
      select reloptions from pg_class where relname = 'professionals_public';
    `)) as { rows: { reloptions: string[] | null }[] };
    expect(view.rows).toHaveLength(1);
    expect((view.rows[0]!.reloptions ?? []).join(" ")).toContain("security_invoker=false");
  });
});
