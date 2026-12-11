// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DeleteByIdSchema } from "./operational-delete";
import { AgendaEntrySchema, FitInSchema, QueueEntrySchema } from "./client-checkin";

const UUID = "11111111-1111-4111-8111-111111111111";

describe("exclusões operacionais — validação e proteção (ORDEM 13 §5)", () => {
  it("DeleteByIdSchema: aceita uuid válido, rejeita o resto", () => {
    expect(DeleteByIdSchema.safeParse({ id: UUID }).success).toBe(true);
    expect(DeleteByIdSchema.safeParse({ id: "1" }).success).toBe(false);
    expect(DeleteByIdSchema.safeParse({ id: "chefe_queue" }).success).toBe(false);
    expect(DeleteByIdSchema.safeParse({}).success).toBe(false);
  });

  it("as exclusões exigem sessão dupla (middleware Supabase + PIN no handler)", () => {
    const src = readFileSync(resolve(__dirname, "operational-delete.functions.ts"), "utf-8");
    expect(src).toContain("requireSupabaseAuth");
    expect(src).toContain("requireChefeSession");
    expect(src).toContain("supabaseAdmin");
    // Tabela fixa no código, por função: o cliente só envia o id.
    for (const call of [
      'deleteById("chefe_queue", data.id)',
      'deleteById("chefe_agenda", data.id)',
      'deleteById("chefe_pendentes", data.id)',
      'deleteById("chefe_reviews", data.id)',
    ]) {
      expect(src).toContain(call);
    }
    expect(DeleteByIdSchema.shape).toEqual(expect.objectContaining({ id: expect.anything() }));
  });
});

describe("check-in público — validação e rate limit (ORDEM 13 §5)", () => {
  it("QueueEntrySchema: nome obrigatório (1–80), telefone opcional (máx. 30)", () => {
    expect(QueueEntrySchema.safeParse({ name: "Davi", phone: "11999999999" }).success).toBe(true);
    expect(QueueEntrySchema.safeParse({ name: "Davi" }).success).toBe(true);
    expect(QueueEntrySchema.safeParse({ name: "" }).success).toBe(false);
    expect(QueueEntrySchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
    expect(QueueEntrySchema.safeParse({ name: "Davi", phone: "x".repeat(31) }).success).toBe(false);
  });

  it("FitInSchema: nome e referência com limites", () => {
    expect(FitInSchema.safeParse({ name: "Davi", referencia: "perto" }).success).toBe(true);
    expect(FitInSchema.safeParse({ name: "", referencia: "x" }).success).toBe(false);
    expect(FitInSchema.safeParse({ name: "Davi", referencia: "x".repeat(121) }).success).toBe(
      false,
    );
  });

  it("AgendaEntrySchema: data ISO obrigatória", () => {
    expect(
      AgendaEntrySchema.safeParse({
        name: "Davi",
        phone: null,
        scheduledAt: "2026-12-12T14:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(AgendaEntrySchema.safeParse({ name: "Davi", scheduledAt: "amanhã 14h" }).success).toBe(
      false,
    );
    expect(AgendaEntrySchema.safeParse({ name: "Davi" }).success).toBe(false);
  });

  it("o check-in é público por desenho, com rate limit por IP (não é proteção distribuída)", () => {
    const src = readFileSync(resolve(__dirname, "client-checkin.functions.ts"), "utf-8");
    expect(src).not.toContain("requireSupabaseAuth");
    expect(src).toContain("RateLimiter");
    expect(src).toContain("getRequestHeaders");
    expect(src).toContain("x-forwarded-for");
    expect(src).toContain("supabaseAdmin");
  });
});
