// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestDemoReset: vi.fn(),
  removeQueueEntry: vi.fn(),
  cancelAgendaEntry: vi.fn(),
  rejectPendingRequest: vi.fn(),
  deleteReviewEntry: vi.fn(),
  deletePortfolioEntry: vi.fn(),
  deleteStoryEntry: vi.fn(),
  deleteHighlightEntry: vi.fn(),
  deleteHighlightMediaEntry: vi.fn(),
  completeAndNextRequest: vi.fn(),
  acceptPendingRequest: vi.fn(),
  addQueueEntry: vi.fn(),
  requestFitIn: vi.fn(),
  bookAgendaEntry: vi.fn(),
  supabaseCalls: [] as string[],
}));

vi.mock("@/lib/demo-reset.functions", () => ({
  requestDemoReset: mocks.requestDemoReset,
}));

vi.mock("@/lib/operational-delete.functions", () => ({
  removeQueueEntry: mocks.removeQueueEntry,
  cancelAgendaEntry: mocks.cancelAgendaEntry,
  rejectPendingRequest: mocks.rejectPendingRequest,
  deleteReviewEntry: mocks.deleteReviewEntry,
  deletePortfolioEntry: mocks.deletePortfolioEntry,
  deleteStoryEntry: mocks.deleteStoryEntry,
  deleteHighlightEntry: mocks.deleteHighlightEntry,
  deleteHighlightMediaEntry: mocks.deleteHighlightMediaEntry,
  completeAndNextRequest: mocks.completeAndNextRequest,
}));

vi.mock("@/lib/pending-accept.functions", () => ({
  acceptPendingRequest: mocks.acceptPendingRequest,
}));

vi.mock("@/lib/client-checkin.functions", () => ({
  addQueueEntry: mocks.addQueueEntry,
  requestFitIn: mocks.requestFitIn,
  bookAgendaEntry: mocks.bookAgendaEntry,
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

/**
 * Exclusões e check-in via servidor — ORDEM 13 (§5).
 * O store não escreve mais direto nas tabelas nestas 7 operações:
 * a exclusão vai para a server function (sessão dupla) e o check-in
 * para a server function pública (validação + rate limit).
 */
describe("exclusões e check-in via servidor", () => {
  const UUID = "11111111-1111-4111-8111-111111111111";

  beforeEach(() => {
    for (const fn of [
      mocks.removeQueueEntry,
      mocks.cancelAgendaEntry,
      mocks.rejectPendingRequest,
      mocks.deleteReviewEntry,
      mocks.addQueueEntry,
      mocks.requestFitIn,
      mocks.bookAgendaEntry,
    ]) {
      fn.mockReset();
    }
    mocks.supabaseCalls.length = 0;
  });

  it.each([
    ["removeClient", mocks.removeQueueEntry, "removeQueueEntry"],
    ["cancelAgenda", mocks.cancelAgendaEntry, "cancelAgendaEntry"],
    ["recusarPendente", mocks.rejectPendingRequest, "rejectPendingRequest"],
    ["deleteReview", mocks.deleteReviewEntry, "deleteReviewEntry"],
  ])("%s vai ao servidor e NÃO apaga direto", async (method, fn) => {
    fn.mockResolvedValue({ ok: true });
    const store = useChefeStore.getState();
    await (store[method as keyof typeof store] as (id: string) => Promise<void>)(UUID);
    expect(fn).toHaveBeenCalledWith({ data: { id: UUID } });
    expect(mocks.supabaseCalls).not.toContain("delete");
  });

  it("addToQueue vai ao servidor e NÃO insere direto", async () => {
    mocks.addQueueEntry.mockResolvedValue({
      id: UUID,
      name: "Davi",
      phone: null,
      position: 1,
    });
    await useChefeStore.getState().addToQueue("Davi", undefined);
    expect(mocks.addQueueEntry).toHaveBeenCalledWith({
      data: { name: "Davi", phone: null },
    });
    expect(mocks.supabaseCalls).not.toContain("insert");
  });

  it("pedirEncaixe vai ao servidor e retorna a linha; falha retorna null", async () => {
    mocks.requestFitIn.mockResolvedValue({
      id: UUID,
      name: "Davi",
      phone: "",
      referencia: "perto",
      perfil: "encaixe",
      qtd: 1,
    });
    const ok = await useChefeStore.getState().pedirEncaixe({
      name: "Davi",
      referencia: "perto",
    });
    expect(ok?.id).toBe(UUID);
    expect(mocks.supabaseCalls).not.toContain("insert");

    mocks.requestFitIn.mockRejectedValue(new Error("Muitas requisições."));
    const fail = await useChefeStore.getState().pedirEncaixe({
      name: "Davi",
      referencia: "perto",
    });
    expect(fail).toBeNull();
  });

  it("bookAgenda vai ao servidor e retorna o agendamento; falha retorna null", async () => {
    mocks.bookAgendaEntry.mockResolvedValue({
      id: UUID,
      name: "Davi",
      phone: null,
      scheduled_at: "2026-12-12T14:00:00.000Z",
      status: "pendente",
      notified_leave: false,
    });
    const ok = await useChefeStore.getState().bookAgenda({
      name: "Davi",
      phone: "11999999999",
      scheduledAt: new Date("2026-12-12T14:00:00.000Z"),
    });
    expect(ok?.id).toBe(UUID);
    expect(mocks.supabaseCalls).not.toContain("insert");

    mocks.bookAgendaEntry.mockRejectedValue(new Error("Muitas requisições."));
    const fail = await useChefeStore.getState().bookAgenda({
      name: "Davi",
      phone: "11999999999",
      scheduledAt: new Date("2026-12-12T14:00:00.000Z"),
    });
    expect(fail).toBeNull();
  });
});

/**
 * Operações destrutivas BLOQUEADAS — ORDEM 14 (§3/§4).
 * O store chama a server function bloqueada ANTES de qualquer escrita:
 * quando ela rejeita com FEATURE_DISABLED, nada é escrito direto e o
 * erro propaga (sem sucesso falso, sem estado local alterado).
 */
describe("operações destrutivas bloqueadas", () => {
  const UUID = "11111111-1111-4111-8111-111111111111";
  const blocked = new Error(
    "FEATURE_DISABLED: exclusão operacional bloqueada até a identidade por profissional (ORDEM 14 §3).",
  );

  beforeEach(() => {
    for (const fn of [
      mocks.removeQueueEntry,
      mocks.cancelAgendaEntry,
      mocks.rejectPendingRequest,
      mocks.deleteReviewEntry,
      mocks.deletePortfolioEntry,
      mocks.deleteStoryEntry,
      mocks.deleteHighlightEntry,
      mocks.deleteHighlightMediaEntry,
      mocks.completeAndNextRequest,
      mocks.acceptPendingRequest,
    ]) {
      fn.mockReset();
      fn.mockRejectedValue(blocked);
    }
    mocks.supabaseCalls.length = 0;
    useChefeStore.setState({
      stage: 2,
      extraMinutes: 10,
      queue: [{ id: UUID, name: "Davi", phone: null, position: 1 }],
      pendentes: [
        { id: UUID, name: "Davi", phone: "", referencia: "perto", perfil: "encaixe", qtd: 1 },
      ],
    });
  });

  it.each([
    ["removeClient", mocks.removeQueueEntry, "removeQueueEntry"],
    ["cancelAgenda", mocks.cancelAgendaEntry, "cancelAgendaEntry"],
    ["recusarPendente", mocks.rejectPendingRequest, "rejectPendingRequest"],
    ["deleteReview", mocks.deleteReviewEntry, "deleteReviewEntry"],
  ])("%s: servidor bloqueia → erro propaga, nada é apagado direto", async (method, fn) => {
    const store = useChefeStore.getState();
    await expect(
      (store[method as keyof typeof store] as (id: string) => Promise<void>)(UUID),
    ).rejects.toThrow("FEATURE_DISABLED");
    expect(fn).toHaveBeenCalledWith({ data: { id: UUID } });
    expect(mocks.supabaseCalls).not.toContain("delete");
  });

  it("aceitarPendente: servidor bloqueia → sem insert na fila nem delete do pendente", async () => {
    await expect(useChefeStore.getState().aceitarPendente(UUID)).rejects.toThrow(
      "FEATURE_DISABLED",
    );
    expect(mocks.acceptPendingRequest).toHaveBeenCalledWith({ data: { id: UUID } });
    expect(mocks.supabaseCalls).not.toContain("insert");
    expect(mocks.supabaseCalls).not.toContain("delete");
  });

  it("completeAndNext: servidor bloqueia → fila e estado local intactos", async () => {
    await expect(useChefeStore.getState().completeAndNext()).rejects.toThrow("FEATURE_DISABLED");
    expect(mocks.completeAndNextRequest).toHaveBeenCalled();
    expect(mocks.supabaseCalls).not.toContain("delete");
    expect(mocks.supabaseCalls).not.toContain("update");
    expect(useChefeStore.getState().stage).toBe(2);
    expect(useChefeStore.getState().queue).toHaveLength(1);
  });

  it.each([
    ["deletePortfolio", mocks.deletePortfolioEntry, "deletePortfolioEntry"],
    ["deleteStory", mocks.deleteStoryEntry, "deleteStoryEntry"],
    ["deleteHighlightMedia", mocks.deleteHighlightMediaEntry, "deleteHighlightMediaEntry"],
  ])("%s: servidor bloqueia → sem remoção de arquivo nem delete direto", async (method, fn) => {
    const store = useChefeStore.getState();
    await expect(
      (store[method as keyof typeof store] as (id: string, path: string) => Promise<void>)(
        UUID,
        "portfolio/foto.jpg",
      ),
    ).rejects.toThrow("FEATURE_DISABLED");
    expect(fn).toHaveBeenCalledWith({ data: { id: UUID } });
    expect(mocks.supabaseCalls).not.toContain("delete");
  });

  it("deleteHighlight: servidor bloqueia → sem delete direto", async () => {
    await expect(useChefeStore.getState().deleteHighlight(UUID)).rejects.toThrow(
      "FEATURE_DISABLED",
    );
    expect(mocks.deleteHighlightEntry).toHaveBeenCalledWith({ data: { id: UUID } });
    expect(mocks.supabaseCalls).not.toContain("delete");
  });
});
