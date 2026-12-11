// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DeleteByIdSchema } from "./operational-delete";
import { AgendaEntrySchema, FitInSchema, QueueEntrySchema } from "./client-checkin";

const UUID = "11111111-1111-4111-8111-111111111111";

describe("exclusões operacionais — BLOQUEADAS (ORDEM 14 §3)", () => {
  it("DeleteByIdSchema: aceita uuid válido, rejeita o resto", () => {
    expect(DeleteByIdSchema.safeParse({ id: UUID }).success).toBe(true);
    expect(DeleteByIdSchema.safeParse({ id: "1" }).success).toBe(false);
    expect(DeleteByIdSchema.safeParse({ id: "chefe_queue" }).success).toBe(false);
    expect(DeleteByIdSchema.safeParse({}).success).toBe(false);
  });

  it("as exclusões lançam FEATURE_DISABLED como primeira ação no handler", () => {
    const src = readFileSync(resolve(__dirname, "operational-delete.functions.ts"), "utf-8");
    // Chamada anônima direta continua sem sessão: o middleware permanece.
    expect(src).toContain("requireSupabaseAuth");
    // O caminho de delete sumiu: sem sessão PIN, sem service_role, sem .delete().
    expect(src).not.toContain("requireChefeSession");
    expect(src).not.toContain("supabaseAdmin");
    expect(src).not.toContain(".delete()");
    expect(src).not.toContain("deleteById(");
    // Todas as 10 funções bloqueadas existem e lançam o bloqueio.
    for (const fn of [
      "removeQueueEntry",
      "cancelAgendaEntry",
      "rejectPendingRequest",
      "deleteReviewEntry",
      "deletePortfolioEntry",
      "deleteStoryEntry",
      "deleteHighlightEntry",
      "deleteHighlightMediaEntry",
      "completeAndNextRequest",
    ]) {
      expect(src).toContain(`export const ${fn}`);
    }
    expect(src).toContain("FEATURE_DISABLED");
    expect(src).toContain("ORDEM 14");
    expect(DeleteByIdSchema.shape).toEqual(expect.objectContaining({ id: expect.anything() }));
  });

  it("aceitarPendente lança FEATURE_DISABLED (ORDEM 14 §4)", () => {
    const src = readFileSync(resolve(__dirname, "pending-accept.functions.ts"), "utf-8");
    expect(src).toContain("export const acceptPendingRequest");
    expect(src).toContain("requireSupabaseAuth");
    expect(src).toContain("FEATURE_DISABLED");
    expect(src).not.toContain("supabaseAdmin");
    expect(src).not.toContain(".delete()");
    expect(src).not.toContain(".insert(");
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

  it("o cliente NÃO pode escolher ou sobrescrever IDs internos (ORDEM 14 §4)", () => {
    // Zod descarta chaves desconhecidas: o servidor nunca recebe id nem
    // professional_id, mesmo que o cliente os envie.
    const parsed = QueueEntrySchema.safeParse({
      name: "Davi",
      id: UUID,
      professional_id: UUID,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty("id");
      expect(parsed.data).not.toHaveProperty("professional_id");
    }
    const fitin = FitInSchema.safeParse({
      name: "Davi",
      referencia: "perto",
      id: UUID,
      professional_id: UUID,
    });
    expect(fitin.success).toBe(true);
    if (fitin.success) {
      expect(fitin.data).not.toHaveProperty("id");
      expect(fitin.data).not.toHaveProperty("professional_id");
    }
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
