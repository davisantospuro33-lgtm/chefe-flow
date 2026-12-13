// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { SubscribePushSchema } from "./panel-operations";

/**
 * Push — autorização e vínculo — ORDEM 16 (§5).
 *
 * `subscribePush` é PÚBLICA por desenho (registrado, não disfarçado):
 * qualquer visitante inscreve o próprio dispositivo. O que ela NÃO
 * permite: escolher associação. professional_id/user_id injetados são
 * rejeitados; a associação futura é derivada no servidor.
 */

const VALID = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
  auth: "tBHItJI5svbpez7KI4CCXg",
  clientName: "Ana",
};

describe("SubscribePushSchema", () => {
  it("aceita a inscrição do próprio dispositivo", () => {
    expect(SubscribePushSchema.parse(VALID).endpoint).toBe(VALID.endpoint);
    expect(SubscribePushSchema.parse({ ...VALID, clientName: null }).clientName).toBeNull();
  });

  it("rejeita associação escolhida pelo cliente", () => {
    const uuid = "123e4567-e89b-42d3-a456-426614174000";
    expect(() => SubscribePushSchema.parse({ ...VALID, professional_id: uuid })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, professionalId: uuid })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, user_id: uuid })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, device_label: "meu celular" })).toThrow();
  });

  it("rejeita endpoint inválido ou não-https", () => {
    expect(() => SubscribePushSchema.parse({ ...VALID, endpoint: "http://x.com/push" })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, endpoint: "não é url" })).toThrow();
    expect(() =>
      SubscribePushSchema.parse({ ...VALID, endpoint: `https://x.com/${"a".repeat(2100)}` }),
    ).toThrow();
  });

  it("rejeita chaves fora de base64url e nome gigante", () => {
    expect(() => SubscribePushSchema.parse({ ...VALID, p256dh: "a+b/c=" })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, auth: "" })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...VALID, clientName: "a".repeat(81) })).toThrow();
  });
});

describe("subscribePush no servidor (estático)", () => {
  const src = readFileSync(resolve(__dirname, "panel-operations.functions.ts"), "utf-8");
  const block = src.slice(src.indexOf("export const subscribePush"));

  it("é pública por desenho: sem middleware de sessão, com rate limit", () => {
    expect(block).not.toContain("requireSupabaseAuth");
    expect(block).not.toContain("requirePanelSession");
    expect(block).toContain("pushLimiter.check");
  });

  it("repetição é upsert por endpoint (troca de usuário = nova linha)", () => {
    expect(block).toContain('onConflict: "endpoint"');
  });

  it("não grava associação nenhuma a partir do payload", () => {
    expect(block).not.toContain("professional_id");
    expect(block).not.toContain("user_id");
    expect(block).not.toContain("device_label");
  });
});

describe("migration candidata de associação push (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  const candidate = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261213000002_push_association_candidate.sql"),
    "utf-8",
  );
  const rollback = readFileSync(
    resolve(
      __dirname,
      "../../supabase/migrations/20261213000002_push_association_candidate.rollback.sql",
    ),
    "utf-8",
  );

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create table public.chefe_push_subscriptions (
        id uuid primary key default gen_random_uuid(),
        endpoint text not null unique,
        p256dh text not null,
        auth text not null,
        client_name text,
        created_at timestamptz not null default now()
      );
      insert into public.chefe_push_subscriptions (endpoint, p256dh, auth, client_name)
      values ('https://fcm.googleapis.com/fcm/send/abc', 'k', 'a', 'Ana');
    `);
  }, 120000);

  afterAll(async () => {
    await db?.close();
  }, 30000);

  it("sem professionals: colunas criadas, legado fica sem associação", async () => {
    await db.exec(candidate);
    const { rows } = await db.query<{
      professional_id: string | null;
      user_id: string | null;
      client_name: string;
    }>(`select professional_id, user_id, client_name from public.chefe_push_subscriptions`);
    expect(rows[0]?.professional_id).toBeNull();
    expect(rows[0]?.user_id).toBeNull();
    expect(rows[0]?.client_name).toBe("Ana");
  });

  it("com professionals: FK protege a associação", async () => {
    await db.exec(`
      create table public.professionals (id uuid primary key default gen_random_uuid());
    `);
    await db.exec(candidate);
    await expect(
      db.query(
        `update public.chefe_push_subscriptions
            set professional_id = '123e4567-e89b-42d3-a456-426614174000'`,
      ),
    ).rejects.toThrow(/foreign key/i);
  });

  it("rollback remove associação e preserva a inscrição legada", async () => {
    await db.exec(rollback);
    const { rows } = await db.query<{ cols: number; n: number }>(
      `select (select count(*)::int from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'chefe_push_subscriptions'
                  and column_name in ('professional_id','user_id','device_label','updated_at')) as cols,
              (select count(*)::int from public.chefe_push_subscriptions) as n`,
    );
    expect(rows[0]?.cols).toBe(0);
    expect(rows[0]?.n).toBe(1);
  });
});
