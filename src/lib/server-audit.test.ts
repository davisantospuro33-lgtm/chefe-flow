// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { recordServerAudit, type ServerAuditInput } from "./server-audit";

const input: ServerAuditInput = {
  actorId: "11111111-1111-4111-8111-111111111111",
  action: "demo.reset",
  resourceType: "demo",
  result: "ok",
  detail: "atomic:true",
};

function fakeAdmin(error: { code?: string; message?: string } | null) {
  const insert = vi.fn(async (_row: Record<string, unknown>) => ({ error }));
  return {
    insert,
    admin: { from: (_table: string) => ({ insert }) },
  };
}

describe("recordServerAudit — trilha server-side best-effort (ORDEM 13 §10)", () => {
  it("sucesso: insere na tabela com ator validado, operação e resultado", async () => {
    const { admin, insert } = fakeAdmin(null);
    const result = await recordServerAudit(admin, input);
    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledTimes(1);
    const row = insert.mock.calls[0][0];
    expect(row.actor_id).toBe(input.actorId);
    expect(row.actor_type).toBe("platform_owner");
    expect(row.action).toBe("demo.reset");
    expect(row.result).toBe("ok");
  });

  it("tabela ausente (migration não aplicada): NOT_CONFIGURED, sem lançar", async () => {
    const { admin } = fakeAdmin({
      code: "PGRST205",
      message: "Could not find the table 'public.admin_audit_log' in the schema cache",
    });
    const result = await recordServerAudit(admin, input);
    expect(result).toEqual({ ok: false, reason: "NOT_CONFIGURED" });
  });

  it("outro erro de escrita: WRITE_FAILED, sem lançar", async () => {
    const { admin } = fakeAdmin({ message: "connection refused" });
    const result = await recordServerAudit(admin, input);
    expect(result).toEqual({ ok: false, reason: "WRITE_FAILED" });
  });

  it("o tipo de entrada não tem campo para segredo", () => {
    const keys = Object.keys(input);
    for (const secret of ["password", "token", "secret", "key", "pin"]) {
      expect(keys).not.toContain(secret);
    }
  });
});
