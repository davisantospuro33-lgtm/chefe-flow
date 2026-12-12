import { z } from "zod";

/**
 * Operações do painel — validação e autorização — ORDEM 15 (§4/§7).
 *
 * Até a ORDEM 14, as operações não destrutivas do painel escreviam DIRETO
 * com a chave anônima (`chefe-store.ts` chamava `supabase.from(...).update`
 * no navegador). Qualquer visitante com a chave pública podia mudar o
 * status do salão, a fila, a agenda e o perfil pelo console — a trava do
 * PIN existia só na interface.
 *
 * A partir daqui, essas operações passam por server functions
 * (`panel-operations.functions.ts`) com:
 * 1. sessão Supabase validada no servidor (middleware `requireSupabaseAuth`);
 * 2. sessão profissional PIN validada no servidor (`requireChefeSession`);
 * 3. validação Zod do payload (este arquivo);
 * 4. alvo FIXO no servidor (singleton id 1, ou linha validada como
 *    existente antes da escrita — o cliente não escolhe o alvo);
 * 5. auditoria server-side (best-effort, `server-audit.ts`).
 *
 * O QUE ISTO NÃO É: autorização por profissional. Não existe membership
 * (a migration de identidade não foi aplicada) e o PIN é uma credencial
 * compartilhada fraca (V-01/V-02). A dupla sessão é a melhor barreira que
 * o sistema atual pode expressar — ela fecha o caminho da APLICAÇÃO
 * (antes, a escrita nem passava pelo servidor). A autorização por
 * profissional real exige migration + membership + checagem de propriedade
 * (ver docs/DELETE_AUTHORIZATION_AUDIT.md e
 * docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md). O RLS aberto (V-03) continua
 * permitindo escrita direta via PostgREST com a chave anônima até a
 * candidata RLS ser aplicada.
 */

// ---------------------------------------------------------------------------
// Autorização (pura, testável) — mesmo formato de `authorizeDemoReset`.
// ---------------------------------------------------------------------------

export interface PanelOperationAuthorization {
  /** Sessão Supabase validada (middleware requireSupabaseAuth). */
  hasSupabaseSession: boolean;
  /** Sessão profissional PIN validada (requireChefeSession, servidor). */
  hasPinSession: boolean;
}

export function authorizePanelOperation(input: PanelOperationAuthorization): {
  allowed: boolean;
  reason?: string;
} {
  if (!input.hasSupabaseSession) {
    return { allowed: false, reason: "A operação exige sessão autenticada." };
  }
  if (!input.hasPinSession) {
    return {
      allowed: false,
      reason: "A operação exige sessão profissional válida.",
    };
  }
  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Esquemas de payload (Zod, strict: chave desconhecida é rejeitada — o
// cliente não injeta `professional_id`, `id` ou campo fora da lista).
// ---------------------------------------------------------------------------

export const ChefeStatusSchema = z.enum(["available", "busy", "break", "closed"]);

export const SetStatusSchema = z.object({ status: ChefeStatusSchema }).strict();

export const SetPessoasSchema = z.object({ count: z.number().int().min(0).max(500) }).strict();

export const IdSchema = z.object({ id: z.string().uuid() }).strict();

export const ReorderQueueSchema = z
  .object({
    ids: z
      .array(z.string().uuid())
      .min(1)
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "ids duplicados na reordenação.",
      }),
  })
  .strict();

export const ProfilePatchSchema = z
  .object({
    username: z.string().min(1).max(80).optional(),
    bio: z.string().max(500).optional(),
    headline: z.string().max(120).optional(),
    avatarUrl: z.string().url().max(2048).nullable().optional(),
    workspacePhotoUrl: z.string().url().max(2048).nullable().optional(),
    postsCount: z.string().max(20).optional(),
    cutsCount: z.string().max(20).optional(),
    rating: z.string().max(10).optional(),
    phoneOfficial: z.string().max(30).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    servicePrice: z.string().max(20).optional(),
    serviceDurationMin: z.number().int().min(5).max(480).optional(),
    serviceOpenHour: z.number().int().min(0).max(23).optional(),
    serviceCloseHour: z.number().int().min(0).max(23).optional(),
    serviceDays: z
      .array(z.number().int().min(0).max(6))
      .max(7)
      .refine((d) => new Set(d).size === d.length, {
        message: "dias duplicados.",
      })
      .optional(),
    serviceBufferMin: z.number().int().min(0).max(120).optional(),
    aiGreeting: z.string().max(500).optional(),
  })
  .strict()
  .refine((p) => Object.keys(p).length > 0, {
    message: "patch vazio.",
  })
  .refine(
    (p) =>
      p.serviceOpenHour === undefined ||
      p.serviceCloseHour === undefined ||
      p.serviceCloseHour > p.serviceOpenHour,
    { message: "fechamento deve ser depois da abertura." },
  );

export type ProfilePatch = z.infer<typeof ProfilePatchSchema>;

/** Colunas reais de `chefe_profile` (migrations legadas) — o patch do
 * cliente é mapeado só para estas colunas; nada fora da lista chega ao banco. */
const PROFILE_COLUMN: Record<keyof ProfilePatch, string> = {
  username: "username",
  bio: "bio",
  headline: "headline",
  avatarUrl: "avatar_url",
  workspacePhotoUrl: "workspace_photo_url",
  postsCount: "posts_count",
  cutsCount: "cuts_count",
  rating: "rating",
  phoneOfficial: "phone_official",
  latitude: "latitude",
  longitude: "longitude",
  servicePrice: "service_price",
  serviceDurationMin: "service_duration_min",
  serviceOpenHour: "service_open_hour",
  serviceCloseHour: "service_close_hour",
  serviceDays: "service_days",
  serviceBufferMin: "service_buffer_min",
  aiGreeting: "ai_greeting",
};

export function profilePatchToRow(patch: ProfilePatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    row[PROFILE_COLUMN[key as keyof ProfilePatch]] = value;
  }
  return row;
}

export const CreateHighlightSchema = z.object({ title: z.string().min(1).max(80) }).strict();

// ---------------------------------------------------------------------------
// Mídia (§7): pastas, tipos e tamanhos permitidos. O caminho é gerado NO
// SERVIDOR; o cliente nunca escolhe onde o arquivo vai parar.
// ---------------------------------------------------------------------------

/** Pastas do bucket `chefe-media` — as usadas pelo código legado
 * (`portfolio`, `stories`, `highlights`, `avatar`, `bancada`). O cliente
 * nunca inventa uma pasta: o servidor só emite upload para estas. */
export const MEDIA_FOLDER = ["portfolio", "stories", "highlights", "avatar", "bancada"] as const;
export type MediaFolder = (typeof MEDIA_FOLDER)[number];

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp"] as const;
const VIDEO_EXT = ["mp4", "mov", "webm"] as const;
export const MEDIA_EXT = [...IMAGE_EXT, ...VIDEO_EXT] as const;
export type MediaExt = (typeof MEDIA_EXT)[number];

/** Limites de upload (o código antigo não tinha limite nenhum). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export function maxBytesForExt(ext: string): number {
  return (VIDEO_EXT as readonly string[]).includes(ext) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
}

export function contentTypeMatchesExt(contentType: string, ext: string): boolean {
  if ((IMAGE_EXT as readonly string[]).includes(ext)) {
    return contentType.startsWith("image/");
  }
  if ((VIDEO_EXT as readonly string[]).includes(ext)) {
    return contentType.startsWith("video/");
  }
  return false;
}

export const MediaUploadRequestSchema = z
  .object({
    folder: z.enum(MEDIA_FOLDER),
    ext: z.enum(MEDIA_EXT),
    contentType: z.string().min(1).max(100),
    sizeBytes: z.number().int().min(1),
  })
  .strict()
  .refine((r) => contentTypeMatchesExt(r.contentType, r.ext), {
    message: "contentType incompatível com a extensão.",
  })
  .refine((r) => r.sizeBytes <= maxBytesForExt(r.ext), {
    message: "arquivo acima do limite.",
  });

export const MEDIA_KIND = [
  "portfolio",
  "story",
  "highlight-media",
  "highlight-cover",
  "avatar",
  "workspace",
] as const;
export type MediaKind = (typeof MEDIA_KIND)[number];

export const RegisterMediaSchema = z
  .object({
    kind: z.enum(MEDIA_KIND),
    /** Caminho emitido por `requestMediaUpload` — o padrão é validado
     * aqui de novo: o cliente não registra caminho que não pediu. */
    storagePath: z
      .string()
      .regex(
        /^(portfolio|stories|highlights|avatar|bancada)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|mp4|mov|webm)$/,
      ),
    highlightId: z.string().uuid().optional(),
    caption: z.string().max(300).nullable().optional(),
  })
  .strict()
  .refine(
    (r) =>
      (r.kind === "highlight-media" || r.kind === "highlight-cover") ===
      (r.highlightId !== undefined),
    { message: "highlightId é obrigatório só para mídia/capa de destaque." },
  );

export function mediaTypeForExt(ext: string): "image" | "video" {
  return (VIDEO_EXT as readonly string[]).includes(ext) ? "video" : "image";
}

/** Extensão do nome do arquivo, já estreitada para o enum — ou null quando
 * o tipo não é suportado (o chamador rejeita antes de pedir o upload). */
export function mediaExtFromFilename(name: string): MediaExt | null {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  return (MEDIA_EXT as readonly string[]).includes(ext) ? (ext as MediaExt) : null;
}

/** Gera o caminho do arquivo no servidor (uuid v4, sem input do cliente). */
export function buildMediaPath(folder: MediaFolder, ext: MediaExt): string {
  return `${folder}/${crypto.randomUUID()}.${ext}`;
}

// ---------------------------------------------------------------------------
// Push (§4): inscrição pública por desenho — validação + rate limit, nunca
// sessão. O `professional_id` só existirá após a migration de identidade.
// ---------------------------------------------------------------------------

const BASE64URL = /^[A-Za-z0-9_-]+$/;

export const SubscribePushSchema = z
  .object({
    endpoint: z.string().url().startsWith("https://").max(2048),
    p256dh: z.string().min(1).max(256).regex(BASE64URL),
    auth: z.string().min(1).max(256).regex(BASE64URL),
    clientName: z.string().min(1).max(80).nullable().optional(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Computação server-side (pura): o servidor lê o valor atual do banco e
// calcula o próximo — o cliente nunca dita o novo contador.
// ---------------------------------------------------------------------------

export function nextPresencial(current: number, op: "inc" | "dec"): number {
  return op === "inc" ? current + 1 : Math.max(0, current - 1);
}

export function nextStage(current: number): number {
  return Math.max(current, 2);
}

export function nextExtraMinutes(current: number): number {
  return current + 10;
}

/** A reordenação deve conter exatamente o conjunto atual da fila — sem
 * dropar, duplicar ou injetar linhas pela reordenação. */
export function validateReorderSet(
  currentIds: string[],
  requestedIds: string[],
): { ok: true } | { ok: false; reason: string } {
  if (new Set(requestedIds).size !== requestedIds.length) {
    return { ok: false, reason: "ids duplicados na reordenação." };
  }
  const current = new Set(currentIds);
  if (requestedIds.length !== currentIds.length) {
    return {
      ok: false,
      reason: "a reordenação deve conter exatamente a fila atual.",
    };
  }
  if (requestedIds.some((id) => !current.has(id))) {
    return { ok: false, reason: "id desconhecido na reordenação." };
  }
  return { ok: true };
}
