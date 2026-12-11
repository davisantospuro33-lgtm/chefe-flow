// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestDemoReset: vi.fn(),
  supabaseCalls: [] as string[],
}));

vi.mock("@/lib/demo-reset.functions", () => ({
  requestDemoReset: mocks.requestDemoReset,
}));

vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  const record = (name: string) => {
    mocks.supabaseCalls.push(name);
    return chain;
  };
  for (const method of [
    "select",
    "insert",
    "update",
    "delete",
    "upsert",
    "eq",
    "neq",
    "order",
    "limit",
    "single",
    "maybeSingle",
  ]) {
    chain[method] = (..._args: unknown[]) => record(method);
  }
  chain.then = undefined;
  return {
    supabase: {
      from: (_table: string) => chain,
      channel: () => ({ on: () => ({ subscribe: () => {} }) }),
      removeChannel: () => {},
    },
  };
});

import { useChefeStore } from "./chefe-store";

/**
 * Regressão do resetDemo — ORDEM 12 (§4, GATE 3).
 *
 * Reprodução (código anterior à ORDEM 12): `resetDemo({ confirmed: true })`
 * chamava `supabase.from("chefe_queue").delete()` direto com a chave
 * anônima — qualquer visitante da vitrine executava o reset pelo console.
 * Após a correção, o store SÓ chama a server function; a escrita direta
 * não acontece nem quando o servidor autoriza, nem quando ele recusa.
 */
describe("resetDemo via servidor", () => {
  beforeEach(() => {
    mocks.requestDemoReset.mockReset();
    mocks.supabaseCalls.length = 0;
    useChefeStore.setState({
      stage: 2,
      extraMinutes: 10,
      presencialCount: 3,
      pessoasNoSalao: 2,
    });
  });

  it("chamada direta com { confirmed: true } vai ao servidor e NÃO apaga a fila direto", async () => {
    mocks.requestDemoReset.mockResolvedValue({ ok: true });
    await useChefeStore.getState().resetDemo({ confirmed: true });
    expect(mocks.requestDemoReset).toHaveBeenCalledWith({
      data: { confirmed: true },
    });
    expect(mocks.supabaseCalls).not.toContain("delete");
    expect(mocks.supabaseCalls).not.toContain("update");
    expect(mocks.supabaseCalls).not.toContain("upsert");
    // Estado local zerado só depois da confirmação do servidor.
    expect(useChefeStore.getState().stage).toBe(0);
    expect(useChefeStore.getState().extraMinutes).toBe(0);
  });

  it("servidor recusa (sem autorização) → nada é apagado e o estado local não muda", async () => {
    mocks.requestDemoReset.mockRejectedValue(
      new Error("resetDemo exige sessão profissional válida."),
    );
    await expect(useChefeStore.getState().resetDemo({ confirmed: true })).rejects.toThrow(
      "sessão profissional",
    );
    expect(mocks.supabaseCalls).toHaveLength(0);
    expect(useChefeStore.getState().stage).toBe(2);
  });

  it("o código do store não contém mais escrita direta no resetDemo", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const source = readFileSync(resolve(__dirname, "chefe-store.ts"), "utf-8");
    const start = source.indexOf("resetDemo: async");
    const end = source.indexOf("\n  },", start);
    const resetBlock = source.slice(start, end);
    expect(resetBlock).toContain("requestDemoReset");
    expect(resetBlock).not.toContain('from("chefe_queue")');
    expect(resetBlock).not.toContain(".delete()");
  });
});
