// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  authorizePanelOperation,
  contentTypeMatchesExt,
  CreateHighlightSchema,
  IdSchema,
  maxBytesForExt,
  MAX_IMAGE_BYTES,
  mediaExtFromFilename,
  MediaUploadRequestSchema,
  nextExtraMinutes,
  nextPresencial,
  nextStage,
  profilePatchToRow,
  ProfilePatchSchema,
  RegisterMediaSchema,
  ReorderQueueSchema,
  SetPessoasSchema,
  SetStatusSchema,
  SubscribePushSchema,
  validateReorderSet,
} from "./panel-operations";

/**
 * Operações do painel — ORDEM 15 (§4/§7).
 *
 * Prova a camada de decisão/validação sem I/O: autorização de dupla
 * sessão, rejeição de payload fora do contrato (inclui a tentativa de
 * injetar `professional_id`), cálculo server-side dos contadores e a
 * regra de que a reordenação não muda o conjunto da fila.
 */

const UUID = "11111111-1111-4111-8111-111111111111";
const UUID2 = "22222222-2222-4222-8222-222222222222";

describe("authorizePanelOperation", () => {
  it("dupla sessão válida → permitido", () => {
    expect(authorizePanelOperation({ hasSupabaseSession: true, hasPinSession: true })).toEqual({
      allowed: true,
    });
  });

  it("sem sessão Supabase → negado (mesmo com PIN)", () => {
    const r = authorizePanelOperation({ hasSupabaseSession: false, hasPinSession: true });
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/autenticada/);
  });

  it("sem sessão PIN → negado (mesmo autenticado)", () => {
    const r = authorizePanelOperation({ hasSupabaseSession: true, hasPinSession: false });
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/profissional/);
  });

  it("visitante (nada) → negado", () => {
    expect(
      authorizePanelOperation({ hasSupabaseSession: false, hasPinSession: false }).allowed,
    ).toBe(false);
  });
});

describe("esquemas de payload", () => {
  it("SetStatus aceita só os 4 estados", () => {
    expect(SetStatusSchema.parse({ status: "break" }).status).toBe("break");
    expect(() => SetStatusSchema.parse({ status: "aberto" })).toThrow();
    expect(() => SetStatusSchema.parse({ status: "available", professional_id: UUID })).toThrow();
  });

  it("SetPessoas aceita 0..500", () => {
    expect(SetPessoasSchema.parse({ count: 0 }).count).toBe(0);
    expect(() => SetPessoasSchema.parse({ count: -1 })).toThrow();
    expect(() => SetPessoasSchema.parse({ count: 501 })).toThrow();
    expect(() => SetPessoasSchema.parse({ count: 1.5 })).toThrow();
  });

  it("ReorderQueue rejeita duplicata e lista vazia", () => {
    expect(ReorderQueueSchema.parse({ ids: [UUID, UUID2] }).ids).toHaveLength(2);
    expect(() => ReorderQueueSchema.parse({ ids: [UUID, UUID] })).toThrow();
    expect(() => ReorderQueueSchema.parse({ ids: [] })).toThrow();
    expect(() => ReorderQueueSchema.parse({ ids: ["nao-uuid"] })).toThrow();
  });

  it("ProfilePatch rejeita injeção de professional_id e campo desconhecido", () => {
    expect(() => ProfilePatchSchema.parse({ professional_id: UUID })).toThrow();
    expect(() => ProfilePatchSchema.parse({ username: "chefe", ownerId: UUID })).toThrow();
    expect(() => ProfilePatchSchema.parse({})).toThrow(/vazio/);
  });

  it("ProfilePatch rejeita valores fora dos limites", () => {
    expect(() => ProfilePatchSchema.parse({ username: "x".repeat(81) })).toThrow();
    expect(() => ProfilePatchSchema.parse({ latitude: 91 })).toThrow();
    expect(() => ProfilePatchSchema.parse({ longitude: -181 })).toThrow();
    expect(() => ProfilePatchSchema.parse({ serviceDurationMin: 481 })).toThrow();
    expect(() => ProfilePatchSchema.parse({ serviceDays: [0, 0] })).toThrow();
    expect(() => ProfilePatchSchema.parse({ serviceDays: [7] })).toThrow();
    expect(() => ProfilePatchSchema.parse({ aiGreeting: "x".repeat(501) })).toThrow();
  });

  it("ProfilePatch rejeita fechamento antes da abertura", () => {
    expect(() => ProfilePatchSchema.parse({ serviceOpenHour: 20, serviceCloseHour: 9 })).toThrow(
      /fechamento/,
    );
    expect(
      ProfilePatchSchema.parse({ serviceOpenHour: 9, serviceCloseHour: 20 }).serviceCloseHour,
    ).toBe(20);
  });

  it("profilePatchToRow mapeia só colunas reais do chefe_profile", () => {
    const row = profilePatchToRow({
      username: "chefe",
      avatarUrl: "https://x/foto.jpg",
      serviceOpenHour: 9,
      latitude: -23.5,
    });
    expect(row).toEqual({
      username: "chefe",
      avatar_url: "https://x/foto.jpg",
      service_open_hour: 9,
      latitude: -23.5,
    });
  });

  it("CreateHighlight exige título 1..80", () => {
    expect(CreateHighlightSchema.parse({ title: "Cortes" }).title).toBe("Cortes");
    expect(() => CreateHighlightSchema.parse({ title: "" })).toThrow();
    expect(() => CreateHighlightSchema.parse({ title: "x".repeat(81) })).toThrow();
  });

  it("IdSchema aceita só uuid", () => {
    expect(IdSchema.parse({ id: UUID }).id).toBe(UUID);
    expect(() => IdSchema.parse({ id: "123" })).toThrow();
  });
});

describe("validação de mídia", () => {
  it("contentType precisa combinar com a extensão", () => {
    expect(contentTypeMatchesExt("image/jpeg", "jpg")).toBe(true);
    expect(contentTypeMatchesExt("video/mp4", "jpg")).toBe(false);
    expect(contentTypeMatchesExt("video/mp4", "mp4")).toBe(true);
    expect(contentTypeMatchesExt("image/png", "mp4")).toBe(false);
  });

  it("limite de imagem é menor que o de vídeo", () => {
    expect(maxBytesForExt("jpg")).toBe(MAX_IMAGE_BYTES);
    expect(maxBytesForExt("mp4")).toBeGreaterThan(MAX_IMAGE_BYTES);
  });

  it("MediaUploadRequest rejeita pasta, extensão, tipo e tamanho inválidos", () => {
    const base = { folder: "portfolio", ext: "jpg", contentType: "image/jpeg", sizeBytes: 100 };
    expect(MediaUploadRequestSchema.parse(base).folder).toBe("portfolio");
    expect(() => MediaUploadRequestSchema.parse({ ...base, folder: "etc" })).toThrow();
    expect(() => MediaUploadRequestSchema.parse({ ...base, ext: "gif" })).toThrow();
    expect(() => MediaUploadRequestSchema.parse({ ...base, contentType: "video/mp4" })).toThrow();
    expect(() =>
      MediaUploadRequestSchema.parse({ ...base, sizeBytes: MAX_IMAGE_BYTES + 1 }),
    ).toThrow(/limite/);
    expect(() => MediaUploadRequestSchema.parse({ ...base, sizeBytes: 0 })).toThrow();
  });

  it("RegisterMedia exige caminho emitido pelo servidor e highlightId coerente", () => {
    const path = `portfolio/${UUID}.jpg`;
    expect(RegisterMediaSchema.parse({ kind: "portfolio", storagePath: path }).kind).toBe(
      "portfolio",
    );
    expect(() =>
      RegisterMediaSchema.parse({ kind: "portfolio", storagePath: "etc/foto.jpg" }),
    ).toThrow();
    expect(() =>
      RegisterMediaSchema.parse({ kind: "portfolio", storagePath: `portfolio/${UUID}.gif` }),
    ).toThrow();
    expect(() => RegisterMediaSchema.parse({ kind: "highlight-media", storagePath: path })).toThrow(
      /highlightId/,
    );
    expect(() =>
      RegisterMediaSchema.parse({ kind: "avatar", storagePath: path, highlightId: UUID }),
    ).toThrow(/highlightId/);
    expect(
      RegisterMediaSchema.parse({ kind: "highlight-media", storagePath: path, highlightId: UUID })
        .highlightId,
    ).toBe(UUID);
  });

  it("mediaExtFromFilename estreita a extensão ou rejeita", () => {
    expect(mediaExtFromFilename("foto.JPG")).toBe("jpg");
    expect(mediaExtFromFilename("clip.mp4")).toBe("mp4");
    expect(mediaExtFromFilename("foto.gif")).toBeNull();
    expect(mediaExtFromFilename("semext")).toBeNull();
  });
});

describe("SubscribePush", () => {
  it("endpoint precisa ser https e chaves base64url", () => {
    const base = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      p256dh: "abcDEF123-_",
      auth: "xyz789-_",
    };
    expect(SubscribePushSchema.parse(base).endpoint).toContain("https://");
    expect(() => SubscribePushSchema.parse({ ...base, endpoint: "http://x/y" })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...base, p256dh: "a+b/c=" })).toThrow();
    expect(() => SubscribePushSchema.parse({ ...base, clientName: "x".repeat(81) })).toThrow();
  });
});

describe("computação server-side (pura)", () => {
  it("contadores: servidor calcula, cliente não dita", () => {
    expect(nextPresencial(0, "dec")).toBe(0);
    expect(nextPresencial(2, "dec")).toBe(1);
    expect(nextPresencial(2, "inc")).toBe(3);
    expect(nextStage(0)).toBe(2);
    expect(nextStage(1)).toBe(2);
    expect(nextStage(3)).toBe(3);
    expect(nextExtraMinutes(0)).toBe(10);
    expect(nextExtraMinutes(20)).toBe(30);
  });

  it("validateReorderSet: conjunto exato, sem dropar/injetar/duplicar", () => {
    expect(validateReorderSet([UUID, UUID2], [UUID2, UUID])).toEqual({ ok: true });
    expect(validateReorderSet([UUID, UUID2], [UUID, UUID]).ok).toBe(false);
    expect(validateReorderSet([UUID, UUID2], [UUID]).ok).toBe(false);
    expect(validateReorderSet([UUID], [UUID, UUID2]).ok).toBe(false);
    expect(validateReorderSet([UUID], ["33333333-3333-4333-8333-333333333333"]).ok).toBe(false);
  });
});

describe("server functions do painel — estático", () => {
  const src = readFileSync(resolve(__dirname, "panel-operations.functions.ts"), "utf-8");

  it("cada operação do painel exige sessão Supabase (middleware) + sessão PIN", () => {
    expect(src).toContain(".middleware([requireSupabaseAuth])");
    expect(src).toContain("requireChefeSession");
    expect(src).toContain("authorizePanelOperation");
  });

  it("não há escrita com a chave anônima neste arquivo", () => {
    // O cliente anônimo é `@/integrations/supabase/client"` (com aspas);
    // o admin é `client.server` (com ponto) — a asserção distingue os dois.
    expect(src).not.toContain('supabase/client"');
    expect(src).toContain("client.server");
  });

  it("as duas operações sem chamador estão bloqueadas com FEATURE_DISABLED", () => {
    expect(src).toContain("saveReviewRequest");
    expect(src).toContain("saveHighlightRequest");
    expect(src).toContain("FEATURE_DISABLED");
  });

  it("upload e registro passam pelo servidor (URL assinada + existência)", () => {
    expect(src).toContain("requestMediaUpload");
    expect(src).toContain("createSignedUploadUrl");
    expect(src).toContain("registerMediaEntry");
    expect(src).toContain("arquivo não encontrado no Storage");
  });

  it("push é público por desenho, com rate limit", () => {
    expect(src).toContain("subscribePush");
    expect(src).toContain("pushLimiter");
  });
});

describe("store: operações do painel não escrevem direto", () => {
  const source = readFileSync(resolve(__dirname, "chefe-store.ts"), "utf-8");

  function methodBlock(name: string): string {
    const start = source.indexOf(`${name}: async`);
    if (start < 0) throw new Error(`método ${name} não encontrado no store`);
    const end = source.indexOf("\n  },", start);
    return source.slice(start, end);
  }

  it.each([
    ["setStatus", "setPanelStatus"],
    ["setPessoasNoSalao", "setPessoasNoSalao"],
    ["incPresencial", "incPresencial"],
    ["decPresencial", "decPresencial"],
    ["startCut", "startCut"],
    ["addTenMinutes", "addTenMinutes"],
    ["reorderQueue", "reorderQueue"],
    ["confirmAgenda", "confirmAgenda"],
    ["markAgendaNotified", "markAgendaNotified"],
    ["updateProfile", "updateProfile"],
    ["saveReview", "saveReviewRequest"],
    ["saveHighlight", "saveHighlightRequest"],
    ["createHighlight", "createHighlight"],
  ])("%s vai à server function e não escreve direto na tabela", (method, fn) => {
    const block = methodBlock(method);
    expect(block).toContain(fn);
    expect(block).not.toContain('supabase.from("chefe_');
  });

  it.each(["uploadPortfolio", "uploadStory", "uploadHighlightMedia", "uploadHighlightCover"])(
    "%s usa URL assinada do servidor e registro no servidor",
    (method) => {
      const block = methodBlock(method);
      expect(block).toContain("requestMediaUpload");
      expect(block).toContain("uploadToSignedUrl");
      expect(block).toContain("registerMediaEntry");
      expect(block).not.toContain('supabase.from("chefe_');
      expect(block).not.toContain(".upload(path");
    },
  );
});
