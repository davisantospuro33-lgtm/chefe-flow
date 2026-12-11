// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Prova local (PGlite) da migration candidata de fechamento de RLS —
 * ORDEM 13 (§7). A migration NÃO é aplicada no banco remoto: este teste
 * executa o arquivo SQL localmente, com stubs de auth.users/auth.uid(),
 * tabelas chefe_* mínimas e fixture de storage.objects.
 *
 * Papéis: A = dono de prof1 (publicado) e prof2 (não publicado);
 * B = dono de prof3 (publicado); C = outsider.
 */
const MIGRATIONS = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "supabase",
  "migrations",
);
const IDENTITY_SQL = readFileSync(
  join(MIGRATIONS, "20261209000000_identity_foundation.sql"),
  "utf8",
);
const CANDIDATE_SQL = readFileSync(
  join(MIGRATIONS, "20261211000001_rls_closure_candidate.sql"),
  "utf8",
);

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_C = "33333333-3333-4333-8333-333333333333";
const PROF_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROF_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PROF_3 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ORG_X = "00000000-0000-4000-8000-000000000001";

async function setupDb(db: PGlite) {
  await db.exec(`
    create schema if not exists auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('app.current_user_id', true), '')::uuid
    $$;
    create role anon;
    create role authenticated;
    create role service_role;
    create schema if not exists storage;
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text not null,
      name text not null
    );
    grant usage on schema storage to anon, authenticated, service_role;
    create function storage.foldername(text) returns text[] language sql immutable as $$
      select string_to_array($1, '/')
    $$;
    -- Stub do RPC administrativo (para provar a remoção).
    create function public.chefe_admin_exec_sql(text) returns jsonb
      language sql security definer set search_path = '' as $$ select '{}'::jsonb $$;
  `);
  // Tabelas chefe_* mínimas (sem professional_id — a candidata adiciona).
  await db.exec(`
    create table public.chefe_state (id integer primary key, stage integer not null default 0, extra_minutes integer not null default 0, presencial_count integer not null default 0, instrucoes_do_chefe text not null default '');
    create table public.chefe_status_salao (id integer primary key, pessoas_no_salao integer not null default 0);
    create table public.chefe_profile (id integer primary key, username text not null, bio text not null, avatar_url text, service_price text not null default 'R$ 25,00', service_duration_min integer not null default 40, rating text not null default '4.9', cuts_count text not null default '1.2k', ai_greeting text not null default '', phone_official text);
    create table public.chefe_queue (id uuid primary key, name text not null, phone text, position integer not null default 0);
    create table public.chefe_agenda (id uuid primary key, name text not null, phone text, scheduled_at timestamptz not null, status text not null default 'pendente', notified_leave boolean not null default false);
    create table public.chefe_pendentes (id uuid primary key, name text not null, phone text, referencia text);
    create table public.chefe_portfolio (id uuid primary key);
    create table public.chefe_stories (id uuid primary key);
    create table public.chefe_highlights (id uuid primary key);
    create table public.chefe_highlight_media (id uuid primary key);
    create table public.chefe_reviews (id uuid primary key, name text not null, rating numeric not null default 5, comment text not null);
    create table public.chefe_push_subscriptions (id uuid primary key, endpoint text not null);
    grant select, insert, update, delete, truncate, trigger, references on all tables in schema public to anon, authenticated, service_role;
    grant all on all tables in schema storage to anon, authenticated, service_role;
    -- RLS ligado nas tabelas do fixture (no remoto, as migrations legadas já ligaram).
    alter table public.chefe_state enable row level security;
    alter table public.chefe_status_salao enable row level security;
    alter table public.chefe_profile enable row level security;
    alter table public.chefe_queue enable row level security;
    alter table public.chefe_agenda enable row level security;
    alter table public.chefe_pendentes enable row level security;
    alter table public.chefe_portfolio enable row level security;
    alter table public.chefe_stories enable row level security;
    alter table public.chefe_highlights enable row level security;
    alter table public.chefe_highlight_media enable row level security;
    alter table public.chefe_reviews enable row level security;
    alter table public.chefe_push_subscriptions enable row level security;
    alter table storage.objects enable row level security;
  `);
  await db.exec(IDENTITY_SQL);
}

async function asRole(
  db: PGlite,
  role: "anon" | "authenticated",
  userId: string | null,
  sql: string,
): Promise<{ rows: Record<string, unknown>[] }> {
  await db.exec(`set role ${role};`);
  await db.exec(`select set_config('app.current_user_id', '${userId ?? ""}', false);`);
  try {
    return (await db.query(sql)) as { rows: Record<string, unknown>[] };
  } finally {
    await db.exec(`select set_config('app.current_user_id', '', false);`);
    await db.exec(`reset role;`);
  }
}

describe("RLS closure — backfill guardado (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await setupDb(db);
    await db.exec(`
      insert into auth.users (id) values ('${USER_A}');
      insert into public.organizations (id, name) values ('${ORG_X}', 'Org X');
      insert into public.professionals (id, owner_id, organization_id, display_name, slug, is_published)
        values ('${PROF_1}', '${USER_A}', '${ORG_X}', 'Prof 1', 'prof-1', true);
      insert into public.professional_members (professional_id, user_id, role)
        values ('${PROF_1}', '${USER_A}', 'owner');
      insert into public.chefe_state (id, stage) values (1, 2);
      insert into public.chefe_queue (id, name, position)
        values ('11111111-1111-1111-1111-111111111111', 'Cliente', 1);
    `);
    await db.exec(CANDIDATE_SQL);
  }, 120000);
  afterAll(async () => {
    await db?.close();
  }, 30000);

  it("com exatamente um profissional, as linhas legadas recebem esse profissional", async () => {
    const state = await db.query(`select professional_id from public.chefe_state where id = 1`);
    expect((state.rows[0] as { professional_id: string }).professional_id).toBe(PROF_1);
    const queue = await db.query(`select professional_id from public.chefe_queue`);
    expect((queue.rows[0] as { professional_id: string }).professional_id).toBe(PROF_1);
  });
});

describe("RLS closure — policies restritivas (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await setupDb(db);
    await db.exec(`
      insert into auth.users (id) values ('${USER_A}'), ('${USER_B}'), ('${USER_C}');
      insert into public.organizations (id, name) values ('${ORG_X}', 'Org X');
      insert into public.professionals (id, owner_id, organization_id, display_name, slug, is_published)
        values
        ('${PROF_1}', '${USER_A}', '${ORG_X}', 'Prof 1', 'prof-1', true),
        ('${PROF_2}', '${USER_A}', '${ORG_X}', 'Prof 2', 'prof-2', false),
        ('${PROF_3}', '${USER_B}', '${ORG_X}', 'Prof 3', 'prof-3', true);
      insert into public.professional_members (professional_id, user_id, role)
        values
        ('${PROF_1}', '${USER_A}', 'owner'),
        ('${PROF_2}', '${USER_A}', 'owner'),
        ('${PROF_3}', '${USER_B}', 'owner');
      insert into public.chefe_state (id, stage) values (1, 2);
      insert into public.chefe_profile (id, username, bio, phone_official)
        values (1, 'chefe1', 'bio', '11999999999');
      insert into public.chefe_queue (id, name, phone, position) values
        ('11111111-1111-1111-1111-111111111111', 'Cliente 1', '111', 1),
        ('22222222-2222-2222-2222-222222222222', 'Cliente 2', '222', 1),
        ('33333333-3333-3333-3333-333333333333', 'Cliente 3', '333', 1);
      insert into public.chefe_agenda (id, name, phone, scheduled_at, status) values
        ('44444444-4444-4444-4444-444444444444', 'Cliente 1', '111', '2026-12-12T14:00:00Z', 'pendente');
      insert into public.chefe_push_subscriptions (id, endpoint) values
        ('55555555-5555-5555-5555-555555555555', 'https://push/exemplo');
      insert into storage.objects (bucket_id, name) values
        ('chefe-media', '${PROF_1}/foto.jpg'),
        ('chefe-media', '${PROF_2}/foto.jpg'),
        ('chefe-media', 'portfolio/foto-antiga.jpg');
    `);
    await db.exec(CANDIDATE_SQL);
    // Atribuição explícita pós-migration (como superusuário, sem RLS):
    // com 3 profissionais o backfill NÃO roda, então as linhas ficam
    // com o dono atribuído aqui para testar as policies.
    await db.exec(`
      update public.chefe_state set professional_id = '${PROF_1}' where id = 1;
      update public.chefe_profile set professional_id = '${PROF_1}' where id = 1;
      update public.chefe_queue set professional_id = '${PROF_1}' where id = '11111111-1111-1111-1111-111111111111';
      update public.chefe_queue set professional_id = '${PROF_2}' where id = '22222222-2222-2222-2222-222222222222';
      update public.chefe_queue set professional_id = '${PROF_3}' where id = '33333333-3333-3333-3333-333333333333';
      update public.chefe_agenda set professional_id = '${PROF_1}' where id = '44444444-4444-4444-4444-444444444444';
      update public.chefe_push_subscriptions set professional_id = '${PROF_1}' where id = '55555555-5555-5555-5555-555555555555';
    `);
  }, 120000);
  afterAll(async () => {
    await db?.close();
  }, 30000);

  it("anon lê a fila só de profissionais publicados", async () => {
    const r = await asRole(db, "anon", null, `select id from public.chefe_queue order by position`);
    expect(r.rows).toHaveLength(2);
  });

  it("anon não escreve na fila (insert viola a policy)", async () => {
    await expect(
      asRole(
        db,
        "anon",
        null,
        `insert into public.chefe_queue (id, name, position, professional_id) values ('66666666-6666-6666-6666-666666666666', 'Invasor', 9, '${PROF_1}')`,
      ),
    ).rejects.toThrow(/row-level security|permission denied/i);
  });

  it("membro A lê os próprios + os publicados; estranho C lê só os publicados; escrita de A em B não afeta nada", async () => {
    // SELECT é união das policies: A vê os próprios (prof1, prof2) + o publicado de B (prof3).
    const a = await asRole(db, "authenticated", USER_A, `select id from public.chefe_queue`);
    expect(a.rows).toHaveLength(3);
    const c = await asRole(db, "authenticated", USER_C, `select id from public.chefe_queue`);
    expect(c.rows).toHaveLength(2);
    // Update de A na linha de B não afeta nada (a policy de membro filtra; a pública é só SELECT).
    await asRole(
      db,
      "authenticated",
      USER_A,
      `update public.chefe_queue set name = 'Alterado' where id = '33333333-3333-3333-3333-333333333333'`,
    );
    const check = await db.query(
      `select name from public.chefe_queue where id = '33333333-3333-3333-3333-333333333333'`,
    );
    expect((check.rows[0] as { name: string }).name).toBe("Cliente 3");
  });

  it("view pública do perfil não expõe telefone; view da agenda não expõe nomes", async () => {
    const profile = await asRole(db, "anon", null, `select * from public.chefe_profile_public`);
    expect(profile.rows).toHaveLength(1);
    expect(profile.rows[0]).not.toHaveProperty("phone_official");
    expect(profile.rows[0]).toHaveProperty("username", "chefe1");
    const agenda = await asRole(db, "anon", null, `select * from public.chefe_agenda_public`);
    expect(agenda.rows).toHaveLength(1);
    expect(agenda.rows[0]).not.toHaveProperty("name");
    expect(agenda.rows[0]).toHaveProperty("status", "pendente");
    // Sem select direto em chefe_profile / chefe_agenda para anon.
    await expect(asRole(db, "anon", null, `select * from public.chefe_profile`)).rejects.toThrow(
      /permission denied/i,
    );
  });

  it("inscrição de push: anon insere com profissional publicado; sem professional_id falha; anon não lê", async () => {
    await asRole(
      db,
      "anon",
      null,
      `insert into public.chefe_push_subscriptions (id, endpoint, professional_id) values ('77777777-7777-7777-7777-777777777777', 'https://push/novo', '${PROF_1}')`,
    );
    await expect(
      asRole(
        db,
        "anon",
        null,
        `insert into public.chefe_push_subscriptions (id, endpoint) values ('88888888-8888-8888-8888-888888888888', 'https://push/sem-dono')`,
      ),
    ).rejects.toThrow(/row-level security|permission denied/i);
    const r = await asRole(db, "anon", null, `select id from public.chefe_push_subscriptions`);
    expect(r.rows).toHaveLength(0);
  });

  it("RPC chefe_admin_exec_sql removido; admin_audit_log existe com RLS e sem leitura anon", async () => {
    const rpc = await db.query(
      `select count(*)::int as n from pg_proc where proname = 'chefe_admin_exec_sql'`,
    );
    expect((rpc.rows[0] as { n: number }).n).toBe(0);
    const rls = await db.query(
      `select relrowsecurity from pg_class where relname = 'admin_audit_log'`,
    );
    expect((rls.rows[0] as { relrowsecurity: boolean }).relrowsecurity).toBe(true);
    // Sem grant e sem policy para anon: a leitura é negada (não retorna 0 linhas).
    await expect(asRole(db, "anon", null, `select id from public.admin_audit_log`)).rejects.toThrow(
      /permission denied/i,
    );
  });

  it("Storage: anon lê só objetos de profissionais publicados; pasta legada não quebra a policy", async () => {
    const r = await asRole(
      db,
      "anon",
      null,
      `select name from storage.objects where bucket_id = 'chefe-media' order by name`,
    );
    expect(r.rows.map((x) => x.name)).toEqual([`${PROF_1}/foto.jpg`]);
    // Membro A lê os próprios diretórios (prof1 e prof2), não o de B.
    const a = await asRole(
      db,
      "authenticated",
      USER_A,
      `select name from storage.objects where bucket_id = 'chefe-media' order by name`,
    );
    expect(a.rows.map((x) => x.name)).toEqual([`${PROF_1}/foto.jpg`, `${PROF_2}/foto.jpg`]);
  });
});

const ROLLBACK_SQL = readFileSync(
  join(MIGRATIONS, "20261211000001_rls_closure_candidate.rollback.sql"),
  "utf8",
);
const LEGACY_TABLES = [
  "chefe_state",
  "chefe_status_salao",
  "chefe_profile",
  "chefe_queue",
  "chefe_agenda",
  "chefe_pendentes",
  "chefe_portfolio",
  "chefe_stories",
  "chefe_highlights",
  "chefe_highlight_media",
  "chefe_reviews",
  "chefe_push_subscriptions",
];

function originalPoliciesSql(): string[] {
  // Extrai as 48 policies originais das migrations legadas (fonte única:
  // os arquivos SQL do repo). O teste prova o rollback contra a definição
  // real, não contra uma cópia colada no teste.
  const files = readdirSync(MIGRATIONS).filter((f: string) => /^2026(07|08)/.test(f));
  const out: string[] = [];
  for (const f of files) {
    const text = readFileSync(join(MIGRATIONS, f), "utf8");
    const found = text.match(/CREATE POLICY "[^"]*" ON [a-z_.]* FOR [A-Z]+[^;]*;/gi) ?? [];
    out.push(...found);
  }
  return out;
}

async function snapshotPolicies(db: PGlite) {
  const { rows } = (await db.query(
    `
    select schemaname, tablename, policyname, cmd, roles::text, qual, with_check
    from pg_policies
    where (schemaname = 'public' and tablename = any($1::text[]))
       or (schemaname = 'storage' and tablename = 'objects')
    order by schemaname, tablename, policyname
  `,
    [LEGACY_TABLES],
  )) as { rows: Record<string, unknown>[] };
  return rows;
}

async function snapshotGrants(db: PGlite) {
  const { rows } = (await db.query(
    `
    select grantee, table_schema, table_name, privilege_type
    from information_schema.role_table_grants
    where grantee in ('anon', 'authenticated')
      and ((table_schema = 'public' and table_name = any($1::text[]))
        or (table_schema = 'storage' and table_name = 'objects'))
    order by grantee, table_schema, table_name, privilege_type
  `,
    [LEGACY_TABLES],
  )) as { rows: Record<string, unknown>[] };
  return rows;
}

/**
 * Rollback semântico — ORDEM 14 (§6).
 *
 * Aplica as policies originais (extraídas das migrations legadas),
 * fotografa policies + grants, aplica a candidata, aplica o rollback e
 * compara: o estado restaurado tem que ser idêntico ao fotografado
 * (nome, tabela, comando, roles, USING, WITH CHECK + grants).
 * O rollback é PARCIAL por desenho: o RPC `chefe_admin_exec_sql` NÃO é
 * restaurado, as colunas/índices `professional_id` ficam e o backfill
 * não é desfeito — o teste prova cada uma dessas exceções.
 */
describe("RLS closure — rollback semântico (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await setupDb(db);
  });
  afterAll(async () => {
    await db.close();
  });

  it("candidata + rollback restauram as 48 policies e os grants originais", async () => {
    const originals = originalPoliciesSql();
    expect(originals).toHaveLength(48);
    for (const stmt of originals) await db.exec(stmt);
    const beforePolicies = await snapshotPolicies(db);
    expect(beforePolicies).toHaveLength(48);
    const beforeGrants = await snapshotGrants(db);

    await db.exec(CANDIDATE_SQL);
    // A candidata remove as 48 e cria as restritivas.
    const during = await snapshotPolicies(db);
    expect(during).not.toEqual(beforePolicies);
    expect(during.length).toBeLessThan(48);

    await db.exec(ROLLBACK_SQL);
    const afterPolicies = await snapshotPolicies(db);
    const afterGrants = await snapshotGrants(db);
    expect(afterPolicies).toEqual(beforePolicies);
    expect(afterGrants).toEqual(beforeGrants);
  });

  it("o rollback remove as views e a tabela de auditoria; o RPC NÃO volta (PARCIAL declarado)", async () => {
    const views = await db.query(
      `select count(*)::int as n from pg_views where schemaname = 'public' and viewname in ('chefe_profile_public', 'chefe_agenda_public')`,
    );
    expect((views.rows[0] as { n: number }).n).toBe(0);
    const audit = await db.query(`select to_regclass('public.admin_audit_log') as t`);
    expect((audit.rows[0] as { t: string | null }).t).toBeNull();
    // O RPC removido pela candidata não é restaurado (precisaria ser
    // recriado a partir do histórico — ver o cabeçalho do rollback).
    const rpc = await db.query(
      `select count(*)::int as n from pg_proc where proname = 'chefe_admin_exec_sql'`,
    );
    expect((rpc.rows[0] as { n: number }).n).toBe(0);
    // As colunas professional_id ficam (inofensivas sob policies abertas).
    const cols = await db.query(
      `select count(*)::int as n from information_schema.columns where table_schema = 'public' and column_name = 'professional_id' and table_name = any($1::text[])`,
      [LEGACY_TABLES],
    );
    expect((cols.rows[0] as { n: number }).n).toBe(12);
  });
});
