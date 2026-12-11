// @vitest-environment node
import { describe, expect, it } from "vitest";
import { executeSequentialReset, type DemoResetAdmin } from "./demo-reset-sequential";

type FailAt = "before" | "state" | "status" | "queue" | null;

/**
 * Cliente admin falso com modelo de estado — ORDEM 13 (§3).
 * Replica o comportamento do PostgREST para os três passos do reset,
 * permitindo injetar falha em cada ponto e observar o estado final.
 */
function fakeAdmin(failAt: FailAt = null) {
  const model = {
    state: { stage: 2, extra_minutes: 10, presencial_count: 3 },
    status: { pessoas_no_salao: 2 },
    queue: ["a", "b", "c"],
    calls: [] as string[],
  };
  const fail = (step: string) =>
    failAt === "before" || failAt === step
      ? { error: { message: `falha injetada em ${step}` } }
      : { error: null };

  const admin: DemoResetAdmin = {
    from: (table: string) => ({
      update: (_patch: Record<string, unknown>) => ({
        eq: async (_col: string, _val: unknown) => {
          model.calls.push(`update:${table}`);
          const r = fail("state");
          if (!r.error) {
            model.state = { stage: 0, extra_minutes: 0, presencial_count: 0 };
          }
          return r;
        },
      }),
      upsert: async (_row: Record<string, unknown>) => {
        model.calls.push(`upsert:${table}`);
        const r = fail("status");
        if (!r.error) model.status = { pessoas_no_salao: 0 };
        return r;
      },
      delete: () => ({
        neq: async (_col: string, _val: unknown) => {
          model.calls.push(`delete:${table}`);
          const r = fail("queue");
          if (!r.error) model.queue = [];
          return r;
        },
      }),
    }),
  };
  return { admin, model };
}

describe("executeSequentialReset — falhas, idempotência e concorrência (ORDEM 13 §3)", () => {
  it("sucesso: três passos em ordem, resultado explícito por passo, atomic=false", async () => {
    const { admin, model } = fakeAdmin();
    const result = await executeSequentialReset(admin);
    expect(result).toEqual({
      ok: true,
      atomic: false,
      steps: [
        { step: "state", ok: true },
        { step: "status", ok: true },
        { step: "queue", ok: true },
      ],
    });
    expect(model.calls).toEqual([
      "update:chefe_state",
      "upsert:chefe_status_salao",
      "delete:chefe_queue",
    ]);
    expect(model.state.stage).toBe(0);
    expect(model.queue).toHaveLength(0);
  });

  it("falha antes da primeira operação: nada é alterado", async () => {
    const { admin, model } = fakeAdmin("before");
    await expect(executeSequentialReset(admin)).rejects.toThrow("passo estado");
    expect(model.calls).toHaveLength(1);
    expect(model.state.stage).toBe(2);
    expect(model.queue).toHaveLength(3);
  });

  it("falha durante a primeira operação: status e fila intactos", async () => {
    const { admin, model } = fakeAdmin("state");
    await expect(executeSequentialReset(admin)).rejects.toThrow("passo estado");
    expect(model.calls).toEqual(["update:chefe_state"]);
    expect(model.status.pessoas_no_salao).toBe(2);
    expect(model.queue).toHaveLength(3);
  });

  it("falha durante a segunda operação: fila intacta (passo destrutivo não roda)", async () => {
    const { admin, model } = fakeAdmin("status");
    await expect(executeSequentialReset(admin)).rejects.toThrow("passo status");
    expect(model.calls).toEqual(["update:chefe_state", "upsert:chefe_status_salao"]);
    expect(model.queue).toHaveLength(3);
    expect(model.state.stage).toBe(0);
  });

  it("falha durante a operação destrutiva: erro nomeia a fila; estado e status já zerados (parcial, declarado)", async () => {
    const { admin, model } = fakeAdmin("queue");
    await expect(executeSequentialReset(admin)).rejects.toThrow("passo fila");
    expect(model.calls).toHaveLength(3);
    expect(model.queue).toHaveLength(3);
    // Parcialidade declarada: o caminho sequencial NÃO é atômico. O RPC
    // transacional (migration candidata) é o que elimina este estado.
  });

  it("segunda tentativa após sucesso: idempotente, retorna ok", async () => {
    const { admin, model } = fakeAdmin();
    const first = await executeSequentialReset(admin);
    const second = await executeSequentialReset(admin);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(model.calls).toHaveLength(6);
    expect(model.state.stage).toBe(0);
    expect(model.queue).toHaveLength(0);
  });

  it("duas chamadas concorrentes: ambas retornam ok e o estado final é consistente", async () => {
    const { admin, model } = fakeAdmin();
    const [a, b] = await Promise.all([
      executeSequentialReset(admin),
      executeSequentialReset(admin),
    ]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(model.state.stage).toBe(0);
    expect(model.status.pessoas_no_salao).toBe(0);
    expect(model.queue).toHaveLength(0);
  });
});
