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
  setPanelStatus: vi.fn(),
  setPessoasNoSalao: vi.fn(),
  incPresencial: vi.fn(),
  decPresencial: vi.fn(),
  startCut: vi.fn(),
  addTenMinutes: vi.fn(),
  reorderQueue: vi.fn(),
  confirmAgenda: vi.fn(),
  markAgendaNotified: vi.fn(),
  updateProfile: vi.fn(),
  saveReviewRequest: vi.fn(),
  saveHighlightRequest: vi.fn(),
  createHighlight: vi.fn(),
  requestMediaUpload: vi.fn(),
  registerMediaEntry: vi.fn(),
  resolveMediaUrls: vi.fn(),
  subscribePush: vi.fn(),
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

vi.mock("@/lib/panel-operations.functions", () => ({
  setPanelStatus: mocks.setPanelStatus,
  setPessoasNoSalao: mocks.setPessoasNoSalao,
  incPresencial: mocks.incPresencial,
  decPresencial: mocks.decPresencial,
  startCut: mocks.startCut,
  addTenMinutes: mocks.addTenMinutes,
  reorderQueue: mocks.reorderQueue,
  confirmAgenda: mocks.confirmAgenda,
  markAgendaNotified: mocks.markAgendaNotified,
  updateProfile: mocks.updateProfile,
  saveReviewRequest: mocks.saveReviewRequest,
  saveHighlightRequest: mocks.saveHighlightRequest,
  createHighlight: mocks.createHighlight,
  requestMediaUpload: mocks.requestMediaUpload,
  registerMediaEntry: mocks.registerMediaEntry,
  resolveMediaUrls: mocks.resolveMediaUrls,
  subscribePush: mocks.subscribePush,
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
    "gt",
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
      // Uploads via URL assinada (ORDEM 15 §7): o token vem do servidor.
      storage: {
        from: (_bucket: string) => ({
          uploadToSignedUrl: (..._args: unknown[]) => {
            mocks.supabaseCalls.push("uploadToSignedUrl");
            return Promise.resolve({ data: {}, error: null });
          },
          remove: (..._args: unknown[]) => {
            mocks.supabaseCalls.push("remove");
            return Promise.resolve({ data: {}, error: null });
          },
        }),
      },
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
      data: { name: "Davi", phone: null, idempotencyKey: expect.any(String) },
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

/**
 * Operações do painel via servidor — ORDEM 15 (§4/§7).
 * Até a ORDEM 14 o store escrevia direto com a chave anônima nestas
 * operações; agora cada escrita passa pela server function (dupla sessão
 * + validação + alvo fixo). O estado local só muda depois que o servidor
 * confirma; a recusa do servidor não produz sucesso falso nem escrita
 * parcial. Uploads usam URL assinada emitida pelo servidor.
 */
describe("operações do painel via servidor", () => {
  const UUID = "11111111-1111-4111-8111-111111111111";
  const UUID2 = "22222222-2222-4222-8222-222222222222";

  beforeEach(() => {
    for (const fn of [
      mocks.setPanelStatus,
      mocks.setPessoasNoSalao,
      mocks.incPresencial,
      mocks.decPresencial,
      mocks.startCut,
      mocks.addTenMinutes,
      mocks.reorderQueue,
      mocks.confirmAgenda,
      mocks.markAgendaNotified,
      mocks.updateProfile,
      mocks.saveReviewRequest,
      mocks.saveHighlightRequest,
      mocks.createHighlight,
      mocks.requestMediaUpload,
      mocks.registerMediaEntry,
      mocks.resolveMediaUrls,
    ]) {
      fn.mockReset();
    }
    mocks.resolveMediaUrls.mockResolvedValue({ urls: {}, ttlSeconds: 3600 });
    mocks.supabaseCalls.length = 0;
    useChefeStore.setState({
      status: "available",
      stage: 1,
      extraMinutes: 0,
      presencialCount: 2,
      pessoasNoSalao: 3,
      queue: [
        { id: UUID, name: "Davi", phone: null, position: 1 },
        { id: UUID2, name: "Ana", phone: null, position: 2 },
      ],
      profile: { username: "chefe", bio: "bio" } as never,
    });
  });

  it("setStatus vai ao servidor; recusa não muda o estado local", async () => {
    mocks.setPanelStatus.mockResolvedValue({ status: "break" });
    await useChefeStore.getState().setStatus("break");
    expect(mocks.setPanelStatus).toHaveBeenCalledWith({ data: { status: "break" } });
    expect(mocks.supabaseCalls).not.toContain("update");
    expect(useChefeStore.getState().status).toBe("break");

    mocks.setPanelStatus.mockRejectedValue(
      new Error("A operação exige sessão profissional válida."),
    );
    await expect(useChefeStore.getState().setStatus("closed")).rejects.toThrow(
      "sessão profissional",
    );
    expect(useChefeStore.getState().status).toBe("break");
  });

  it("setPessoasNoSalao fixa o valor no servidor (negativo vira 0 no cliente)", async () => {
    mocks.setPessoasNoSalao.mockResolvedValue({ count: 4 });
    await useChefeStore.getState().setPessoasNoSalao(4);
    expect(mocks.setPessoasNoSalao).toHaveBeenCalledWith({ data: { count: 4 } });
    expect(useChefeStore.getState().pessoasNoSalao).toBe(4);

    mocks.setPessoasNoSalao.mockResolvedValue({ count: 0 });
    await useChefeStore.getState().setPessoasNoSalao(-2);
    expect(mocks.setPessoasNoSalao).toHaveBeenCalledWith({ data: { count: 0 } });
  });

  it("contadores e etapa vêm do servidor; recusa não muda o estado local", async () => {
    mocks.incPresencial.mockResolvedValue({ count: 3 });
    await useChefeStore.getState().incPresencial();
    expect(useChefeStore.getState().presencialCount).toBe(3);

    mocks.decPresencial.mockResolvedValue({ count: 2 });
    await useChefeStore.getState().decPresencial();
    expect(useChefeStore.getState().presencialCount).toBe(2);

    mocks.startCut.mockResolvedValue({ stage: 2 });
    await useChefeStore.getState().startCut();
    expect(useChefeStore.getState().stage).toBe(2);

    mocks.addTenMinutes.mockResolvedValue({ extraMinutes: 10 });
    await useChefeStore.getState().addTenMinutes();
    expect(useChefeStore.getState().extraMinutes).toBe(10);

    mocks.startCut.mockRejectedValue(new Error("A operação exige sessão autenticada."));
    await expect(useChefeStore.getState().startCut()).rejects.toThrow("sessão autenticada");
    expect(useChefeStore.getState().stage).toBe(2);
    expect(mocks.supabaseCalls).not.toContain("update");
  });

  it("reorderQueue vai ao servidor; recusa não reordena localmente", async () => {
    mocks.reorderQueue.mockResolvedValue({ count: 2 });
    await useChefeStore.getState().reorderQueue([UUID2, UUID]);
    expect(mocks.reorderQueue).toHaveBeenCalledWith({ data: { ids: [UUID2, UUID] } });
    expect(useChefeStore.getState().queue.map((c) => c.id)).toEqual([UUID2, UUID]);
    expect(useChefeStore.getState().queue[0]?.position).toBe(1);

    mocks.reorderQueue.mockRejectedValue(new Error("id desconhecido na reordenação."));
    await expect(useChefeStore.getState().reorderQueue([UUID, UUID2])).rejects.toThrow(
      "id desconhecido",
    );
    expect(useChefeStore.getState().queue.map((c) => c.id)).toEqual([UUID2, UUID]);
  });

  it("confirmAgenda e markAgendaNotified vão ao servidor e propagam a recusa", async () => {
    mocks.confirmAgenda.mockResolvedValue({ id: UUID });
    await useChefeStore.getState().confirmAgenda(UUID);
    expect(mocks.confirmAgenda).toHaveBeenCalledWith({ data: { id: UUID } });

    mocks.markAgendaNotified.mockRejectedValue(new Error("reserva não encontrada."));
    await expect(useChefeStore.getState().markAgendaNotified(UUID)).rejects.toThrow(
      "reserva não encontrada",
    );
    expect(mocks.supabaseCalls).not.toContain("update");
  });

  it("updateProfile vai ao servidor; recusa não muda o perfil local", async () => {
    mocks.updateProfile.mockResolvedValue({ ok: true });
    await useChefeStore.getState().updateProfile({ bio: "novo" });
    expect(mocks.updateProfile).toHaveBeenCalledWith({ data: { bio: "novo" } });
    expect(useChefeStore.getState().profile.bio).toBe("novo");
    expect(mocks.supabaseCalls).not.toContain("upsert");

    mocks.updateProfile.mockRejectedValue(new Error("fechamento deve ser depois da abertura."));
    await expect(
      useChefeStore.getState().updateProfile({ serviceOpenHour: 20, serviceCloseHour: 9 }),
    ).rejects.toThrow("fechamento");
    expect(useChefeStore.getState().profile.bio).toBe("novo");
  });

  it("saveReview e saveHighlight: sem chamador → FEATURE_DISABLED, sem escrita", async () => {
    const blocked = new Error(
      "FEATURE_DISABLED: operação bloqueada por não ter chamador na aplicação (ORDEM 15 §4).",
    );
    mocks.saveReviewRequest.mockRejectedValue(blocked);
    mocks.saveHighlightRequest.mockRejectedValue(blocked);
    await expect(
      useChefeStore.getState().saveReview({ name: "X", rating: 5, comment: "ok", position: 1 }),
    ).rejects.toThrow("FEATURE_DISABLED");
    await expect(
      useChefeStore
        .getState()
        .saveHighlight({ title: "Destaque", coverImage: null, storyIds: [], orderIndex: 0 }),
    ).rejects.toThrow("FEATURE_DISABLED");
    expect(mocks.supabaseCalls).not.toContain("insert");
    expect(mocks.supabaseCalls).not.toContain("update");
  });

  it("createHighlight vai ao servidor e retorna o id", async () => {
    mocks.createHighlight.mockResolvedValue({ id: UUID });
    const id = await useChefeStore.getState().createHighlight("Cortes");
    expect(id).toBe(UUID);
    expect(mocks.createHighlight).toHaveBeenCalledWith({ data: { title: "Cortes" } });
    expect(mocks.supabaseCalls).not.toContain("insert");
  });

  it("uploadPortfolio usa URL assinada do servidor e registra a linha", async () => {
    mocks.requestMediaUpload.mockResolvedValue({
      storagePath: "portfolio/11111111-1111-4111-8111-111111111111.jpg",
      signedUrl: "https://x/signed",
      token: "tok",
    });
    mocks.registerMediaEntry.mockResolvedValue({ ok: true, url: "https://x/signed" });
    const file = { name: "foto.jpg", type: "image/jpeg", size: 1234 } as unknown as File;
    await useChefeStore.getState().uploadPortfolio(file);
    expect(mocks.requestMediaUpload).toHaveBeenCalledWith({
      data: { folder: "portfolio", ext: "jpg", contentType: "image/jpeg", sizeBytes: 1234 },
    });
    expect(mocks.supabaseCalls).toContain("uploadToSignedUrl");
    expect(mocks.registerMediaEntry).toHaveBeenCalledWith({
      data: {
        kind: "portfolio",
        storagePath: "portfolio/11111111-1111-4111-8111-111111111111.jpg",
      },
    });
    expect(mocks.supabaseCalls).not.toContain("insert");
  });

  it("upload rejeita tipo não suportado antes de pedir a URL assinada", async () => {
    const file = { name: "foto.gif", type: "image/gif", size: 1234 } as unknown as File;
    await expect(useChefeStore.getState().uploadPortfolio(file)).rejects.toThrow(
      "tipo de arquivo não suportado",
    );
    expect(mocks.requestMediaUpload).not.toHaveBeenCalled();
  });

  it("uploadStory e uploadHighlightCover passam pelo servidor", async () => {
    mocks.requestMediaUpload.mockResolvedValue({
      storagePath: "stories/11111111-1111-4111-8111-111111111111.mp4",
      signedUrl: "https://x/signed",
      token: "tok",
    });
    mocks.registerMediaEntry.mockResolvedValue({ ok: true, url: "https://x/signed" });
    const file = { name: "clip.mp4", type: "video/mp4", size: 9999 } as unknown as File;
    await useChefeStore.getState().uploadStory(file, "legenda");
    expect(mocks.requestMediaUpload).toHaveBeenCalledWith({
      data: { folder: "stories", ext: "mp4", contentType: "video/mp4", sizeBytes: 9999 },
    });
    expect(mocks.registerMediaEntry).toHaveBeenCalledWith({
      data: {
        kind: "story",
        storagePath: "stories/11111111-1111-4111-8111-111111111111.mp4",
        caption: "legenda",
      },
    });
    await useChefeStore.getState().uploadHighlightCover(UUID, file);
    expect(mocks.registerMediaEntry).toHaveBeenCalledWith({
      data: {
        kind: "highlight-cover",
        storagePath: "stories/11111111-1111-4111-8111-111111111111.mp4",
        highlightId: UUID,
      },
    });
  });
});
