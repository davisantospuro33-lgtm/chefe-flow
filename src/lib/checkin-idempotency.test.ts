// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import {
  AgendaEntrySchema,
  FitInSchema,
  isQueueEnqueueNotFoundError,
  mapCheckinConflict,
  QueueEntrySchema,
} from "./client-checkin";

/**
 * Idempotência e concorrência dos check-ins — ORDEM 16 (§4).
 *
 * Separação honesta: prevenção de duplo clique (checagem prévia no
 * código) ≠ idempotência garantida no banco (chave + índice único +
 * RPC transacional). A prova local é PGlite sobre a migration
 * candidata; concorrência paralela real e aplicação remota seguem
 * NÃO COMPROVADAS até um Supabase de Preview.
 */

const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("schemas de check-in (strict + idempotencyKey)", () => {
  it("aceita a chave de idempotência e rejeita injeção", () => {
    expect(
      QueueEntrySchema.parse({ name: "Ana", phone: "119999", idempotencyKey: UUID }).idempotencyKey,
    ).toBe(UUID);
    expect(() => QueueEntrySchema.parse({ name: "Ana", professional_id: UUID })).toThrow();
    expect(() => QueueEntrySchema.parse({ name: "Ana", position: 1 })).toThrow();
    expect(() => FitInSchema.parse({ name: "Ana", referencia: "x", id: UUID })).toThrow();
    expect(() =>
      AgendaEntrySchema.parse({
        name: "Ana",
        scheduledAt: "2026-12-15T14:00:00-03:00",
        status: "confirmado",
      }),
    ).toThrow();
  });

  it("chave de idempotência precisa ser uuid", () => {
    expect(() => QueueEntrySchema.parse({ name: "Ana", idempotencyKey: "abc" })).toThrow();
  });
});

describe("mapCheckinConflict", () => {
  it("unique violation vira mensagem clara por operação", () => {
    const err = { code: "23505", message: "duplicate key value violates unique constraint" };
    expect(mapCheckinConflict(err, "queue")).toContain("já está na fila");
    expect(mapCheckinConflict(err, "fitin")).toContain("já foi pedido");
    expect(mapCheckinConflict(err, "agenda")).toContain("já tem uma reserva");
  });

  it("raise do RPC de fila mapeia para a mensagem da fila", () => {
    expect(
      mapCheckinConflict({ code: "23505", message: "QUEUE_PHONE_DUPLICATE" }, "queue"),
    ).toContain("já está na fila");
  });

  it("erro desconhecido não vira duplicado disfarçado", () => {
    expect(
      mapCheckinConflict({ code: "42P01", message: "relation does not exist" }, "queue"),
    ).toBeNull();
    expect(mapCheckinConflict(null, "queue")).toBeNull();
    expect(mapCheckinConflict(undefined, "agenda")).toBeNull();
  });
});

describe("isQueueEnqueueNotFoundError", () => {
  it("só PGRST202 ou a mensagem exata provam ausência do RPC", () => {
    expect(isQueueEnqueueNotFoundError({ code: "PGRST202", message: "x" })).toBe(true);
    expect(
      isQueueEnqueueNotFoundError({
        message: "Could not find the function public.chefe_queue_enqueue in the schema cache",
      }),
    ).toBe(true);
    expect(isQueueEnqueueNotFoundError({ code: "23505", message: "QUEUE_PHONE_DUPLICATE" })).toBe(
      false,
    );
    expect(isQueueEnqueueNotFoundError({ message: "function exploded" })).toBe(false);
    expect(isQueueEnqueueNotFoundError(null)).toBe(false);
  });
});

describe("migration candidata de integridade (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  const candidate = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261213000001_checkin_integrity_candidate.sql"),
    "utf-8",
  );
  const rollback = readFileSync(
    resolve(
      __dirname,
      "../../supabase/migrations/20261213000001_checkin_integrity_candidate.rollback.sql",
    ),
    "utf-8",
  );

  beforeAll(async () => {
    db = new PGlite();
    await db.query(`create role anon nologin`);
    await db.query(`create role authenticated nologin`);
    await db.query(`create role service_role nologin`);
    await db.exec(`
      create table public.chefe_queue (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        phone text,
        position int not null default 0,
        added_at timestamptz not null default now()
      );
      create table public.chefe_agenda (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        phone text,
        scheduled_at timestamptz not null,
        status text not null default 'pendente',
        notified_leave boolean not null default false
      );
      create table public.chefe_pendentes (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        phone text,
        referencia text,
        perfil text,
        qtd int
      );
    `);
    await db.exec(candidate);
  }, 120000);

  afterAll(async () => {
    await db?.close();
  }, 30000);

  async function enqueue(name: string, phone: string | null, key: string | null) {
    const { rows } = await db.query<{ r: { id: string; position: number } }>(
      `select public.chefe_queue_enqueue($1, $2, $3) as r`,
      [name, phone, key],
    );
    return rows[0]!.r;
  }

  it("aloca posições sequenciais sem repetir", async () => {
    const a = await enqueue("Ana", "111", null);
    const b = await enqueue("Beto", "222", null);
    const c = await enqueue("Cida", null, null);
    expect([a.position, b.position, c.position]).toEqual([1, 2, 3]);
  });

  it("replay com a mesma chave devolve a mesma linha, sem duplicar", async () => {
    const first = await enqueue("Davi", "333", UUID);
    const replay = await enqueue("Davi", "333", UUID);
    expect(replay.id).toBe(first.id);
    expect(replay.position).toBe(first.position);
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.chefe_queue where phone = '333'`,
    );
    expect(rows[0]?.n).toBe(1);
  });

  it("telefone duplicado é recusado dentro da transação", async () => {
    await expect(enqueue("Outra Ana", "111", null)).rejects.toThrow(/QUEUE_PHONE_DUPLICATE/);
  });

  it("sem telefone não há dedup de negócio (chave opcional)", async () => {
    const a = await enqueue("Sem Fone", null, null);
    const b = await enqueue("Sem Fone", null, null);
    expect(b.position).toBe(a.position + 1);
  });

  it("índices únicos barram duplicidade de agenda e encaixe no banco", async () => {
    await db.query(
      `insert into public.chefe_agenda (name, phone, scheduled_at)
       values ('Ana', '111', '2026-12-15T14:00:00-03:00')`,
    );
    await expect(
      db.query(
        `insert into public.chefe_agenda (name, phone, scheduled_at)
         values ('Ana 2', '111', '2026-12-15T14:00:00-03:00')`,
      ),
    ).rejects.toThrow(/duplicate key|unique/i);

    await db.query(
      `insert into public.chefe_pendentes (name, phone, referencia, perfil, qtd)
       values ('Ana', '', 'depois do almoço', 'encaixe', 1)`,
    );
    await expect(
      db.query(
        `insert into public.chefe_pendentes (name, phone, referencia, perfil, qtd)
         values ('Ana', '', 'depois do almoço', 'encaixe', 1)`,
      ),
    ).rejects.toThrow(/duplicate key|unique/i);
  });

  it("EXECUTE do RPC é só do service_role", async () => {
    const { rows } = await db.query<{ anon: boolean; auth: boolean; svc: boolean }>(
      `select has_function_privilege('anon', 'public.chefe_queue_enqueue(text,text,uuid)', 'execute') as anon,
              has_function_privilege('authenticated', 'public.chefe_queue_enqueue(text,text,uuid)', 'execute') as auth,
              has_function_privilege('service_role', 'public.chefe_queue_enqueue(text,text,uuid)', 'execute') as svc`,
    );
    expect(rows[0]).toEqual({ anon: false, auth: false, svc: true });
  });

  it("rollback remove RPC, índices e colunas", async () => {
    await db.exec(rollback);
    const { rows } = await db.query<{ cols: number; fn: string | null }>(
      `select (select count(*)::int from information_schema.columns
                where table_schema = 'public' and column_name = 'idempotency_key') as cols,
              to_regprocedure('public.chefe_queue_enqueue(text,text,uuid)')::text as fn`,
    );
    expect(rows[0]?.cols).toBe(0);
    expect(rows[0]?.fn).toBeNull();
  });
});

describe("candidata falha segura com duplicado legado (PGlite)", { timeout: 120000 }, () => {
  it("não aplica por cima de duplicado e não toca os dados", async () => {
    const db = new PGlite();
    try {
      await db.query(`create role anon nologin`);
      await db.query(`create role authenticated nologin`);
      await db.query(`create role service_role nologin`);
      await db.exec(`
        create table public.chefe_queue (
          id uuid primary key default gen_random_uuid(),
          name text not null, phone text, position int not null default 0
        );
        create table public.chefe_agenda (
          id uuid primary key default gen_random_uuid(),
          name text not null, phone text, scheduled_at timestamptz not null
        );
        create table public.chefe_pendentes (
          id uuid primary key default gen_random_uuid(),
          name text not null, phone text, referencia text, perfil text, qtd int
        );
        insert into public.chefe_queue (name, phone, position) values
          ('Ana', '111', 1), ('Ana clone', '111', 2);
      `);
      const candidate = readFileSync(
        resolve(
          __dirname,
          "../../supabase/migrations/20261213000001_checkin_integrity_candidate.sql",
        ),
        "utf-8",
      );
      await expect(db.exec(candidate)).rejects.toThrow(/duplicado/);
      const { rows } = await db.query<{ n: number }>(
        `select count(*)::int as n from public.chefe_queue`,
      );
      expect(rows[0]?.n).toBe(2);
    } finally {
      await db.close();
    }
  }, 120000);
});

describe("check-ins no servidor — caminho transacional (estático)", () => {
  const src = readFileSync(resolve(__dirname, "client-checkin.functions.ts"), "utf-8");

  it("fila tenta o RPC e só cai para o sequencial com ausência comprovada", () => {
    expect(src).toContain('admin.rpc("chefe_queue_enqueue"');
    expect(src).toContain("isQueueEnqueueNotFoundError(rpc.error)");
    expect(src).toContain("atomicidade NÃO é");
  });

  it("replay idempotente e conflito mapeado nas três operações", () => {
    expect(src).toContain("findByIdempotencyKey");
    expect(src).toContain("mapCheckinConflict");
    expect(src).toContain("insertCheckin");
  });
});
