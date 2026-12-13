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

/** Caminho de objeto emitido pelo servidor: `<pasta>/<uuid>.<ext>`. É o
 * ÚNICO formato que o cliente pode registrar ou pedir para resolver —
 * qualquer outra coisa (traversal, pasta inventada, nome livre) é
 * rejeitada antes de tocar o Storage. Definido aqui porque o patch de
 * perfil também o aceita (foto gravada como caminho, ORDEM 16 §2). */
export const MEDIA_STORAGE_PATH_REGEX =
  /^(portfolio|stories|highlights|avatar|bancada)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|mp4|mov|webm)$/;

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
    // Foto: URL externa, caminho de objeto do nosso bucket (ORDEM 16 §2)
    // ou null. URL assinada do nosso bucket é descartada no servidor
    // (`stripSignedMediaUrls`) — nunca persistida.
    avatarUrl: z
      .union([z.string().url().max(2048), z.string().regex(MEDIA_STORAGE_PATH_REGEX)])
      .nullable()
      .optional(),
    workspacePhotoUrl: z
      .union([z.string().url().max(2048), z.string().regex(MEDIA_STORAGE_PATH_REGEX)])
      .nullable()
      .optional(),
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

export function isMediaStoragePath(value: string | null | undefined): value is string {
  return typeof value === "string" && MEDIA_STORAGE_PATH_REGEX.test(value);
}

// ---------------------------------------------------------------------------
// Classificação de mídia (§2 ORDEM 16): público intencional vs privado.
//
// Auditoria do fluxo requestMediaUpload → uploadToSignedUrl →
// registerMediaEntry: TODAS as categorias atuais alimentam a vitrine
// pública do profissional (avatar, foto da bancada, portfólio, stories,
// destaques e capas). Não existe hoje categoria privada no produto.
//
// O defeito corrigido não é a exposição (intencional), é o MECANISMO:
// até a ORDEM 15, o servidor persistia no banco uma URL assinada de
// leitura com validade de 5 anos. Isso é uma capability irrevogável:
// quem lê a linha (RLS aberto, V-03) ganha 5 anos de acesso, mesmo se o
// profissional despublicar o conteúdo depois.
//
// Regra a partir da ORDEM 16:
// - o banco guarda o CAMINHO do objeto, nunca uma URL assinada;
// - a leitura resolve o caminho no servidor com TTL curto (1 h público,
//   5 min privado) — `resolveMediaUrls`;
// - conteúdo privado (quando existir) NUNCA é resolvido pela rota
//   pública: `canResolvePublicly` recusa pasta privada por construção;
// - URL pública (sem assinatura) só quando a exposição for intencional
//   E o bucket/policies permitirem — hoje o bucket é privado, então nem
//   o conteúdo público usa URL pública; usa assinatura curta.
// ---------------------------------------------------------------------------

export type MediaVisibility = "public" | "private";

/** Visibilidade intencional de cada categoria. Categoria nova entra
 * aqui primeiro — sem entrada, não compila (Record exaustivo). */
export const MEDIA_VISIBILITY: Record<MediaKind, MediaVisibility> = {
  avatar: "public", // foto do perfil na vitrine
  workspace: "public", // foto da bancada na vitrine
  portfolio: "public", // trabalhos exibidos na vitrine
  story: "public", // story exibido na vitrine (expira por expires_at)
  "highlight-media": "public", // mídia de destaque na vitrine
  "highlight-cover": "public", // capa de destaque na vitrine
};

/** Pasta → categoria que a usa (workspace grava na pasta legada bancada). */
export const MEDIA_FOLDER_KIND: Record<MediaFolder, MediaKind> = {
  portfolio: "portfolio",
  stories: "story",
  highlights: "highlight-media",
  avatar: "avatar",
  bancada: "workspace",
};

export function mediaVisibilityForFolder(
  folder: string,
  visibility: Record<MediaKind, MediaVisibility> = MEDIA_VISIBILITY,
): MediaVisibility | null {
  const kind = (MEDIA_FOLDER_KIND as Record<string, MediaKind>)[folder];
  return kind ? visibility[kind] : null;
}

/** TTL da URL assinada de leitura. Curto por desenho: a URL é uma
 * capability temporária de exibição, não um endereço permanente. */
export const PUBLIC_MEDIA_URL_TTL_SECONDS = 60 * 60; // 1 hora
export const PRIVATE_MEDIA_URL_TTL_SECONDS = 5 * 60; // 5 minutos

export function mediaUrlTtlSeconds(kind: MediaKind): number {
  return MEDIA_VISIBILITY[kind] === "private"
    ? PRIVATE_MEDIA_URL_TTL_SECONDS
    : PUBLIC_MEDIA_URL_TTL_SECONDS;
}

/** A rota pública de resolução só assina caminho bem-formado de pasta
 * pública. Pasta privada, caminho malformado ou traversal: recusado
 * antes de qualquer chamada ao Storage. */
export function canResolvePublicly(
  storagePath: string,
  visibility: Record<MediaKind, MediaVisibility> = MEDIA_VISIBILITY,
): boolean {
  if (!isMediaStoragePath(storagePath)) return false;
  const folder = storagePath.split("/")[0]!;
  return mediaVisibilityForFolder(folder, visibility) === "public";
}

export const ResolveMediaUrlsSchema = z
  .object({
    paths: z.array(z.string().max(200)).min(1).max(100),
  })
  .strict();

/** Linhas persistidas por categoria — o valor gravado é o CAMINHO, nunca
 * uma URL assinada (ORDEM 16 §2). Funções puras para o teste provar o
 * que vai ao banco sem precisar do Supabase. */
export function portfolioMediaRow(storagePath: string, position: number) {
  return {
    url: storagePath,
    media_type: mediaTypeForExt(storagePath.split(".").pop() ?? "jpg"),
    storage_path: storagePath,
    position,
  };
}

export function storyMediaRow(storagePath: string, caption: string | null) {
  return {
    media_url: storagePath,
    media_type: mediaTypeForExt(storagePath.split(".").pop() ?? "jpg"),
    storage_path: storagePath,
    caption,
  };
}

export function highlightMediaRow(highlightId: string, storagePath: string, position: number) {
  return {
    highlight_id: highlightId,
    url: storagePath,
    media_type: mediaTypeForExt(storagePath.split(".").pop() ?? "jpg"),
    storage_path: storagePath,
    position,
  };
}

/** Coluna do perfil para avatar/bancada — grava o caminho, não a URL. */
export function profileMediaColumn(
  kind: "avatar" | "workspace",
): "avatar_url" | "workspace_photo_url" {
  return kind === "avatar" ? "avatar_url" : "workspace_photo_url";
}

/** Uma URL assinada do nosso bucket nunca pode ser persistida de volta
 * pelo formulário de perfil: ela expira (1 h) e viraria capability
 * gravada. O formulário envia o valor resolvido para exibição; o
 * servidor descarta esse campo — foto só muda via registerMediaEntry. */
export function isSignedMediaUrl(value: string | null | undefined): boolean {
  return typeof value === "string" && value.includes("/storage/v1/object/sign/");
}

export function stripSignedMediaUrls<
  T extends { avatarUrl?: string | null; workspacePhotoUrl?: string | null },
>(patch: T): T {
  const next = { ...patch };
  if (isSignedMediaUrl(next.avatarUrl)) delete next.avatarUrl;
  if (isSignedMediaUrl(next.workspacePhotoUrl)) delete next.workspacePhotoUrl;
  return next;
}

export const RegisterMediaSchema = z
  .object({
    kind: z.enum(MEDIA_KIND),
    /** Caminho emitido por `requestMediaUpload` — o padrão é validado
     * aqui de novo: o cliente não registra caminho que não pediu. */
    storagePath: z.string().regex(MEDIA_STORAGE_PATH_REGEX),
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
// Push (§5 ORDEM 16): inscrição PÚBLICA por desenho — validação strict +
// rate limit, nunca sessão. Classificação explícita: qualquer visitante
// pode inscrever o PRÓPRIO dispositivo (endpoint + chaves só existem no
// navegador dele). O cliente NÃO escolhe associação: `professional_id`,
// `user_id` e `device_label` injetados são rejeitados pelo strict — a
// associação futura é derivada no servidor do contexto validado
// (membership/sessão), nunca de identificador do navegador. Até a
// identidade existir, a inscrição fica sem associação (singleton) e
// NENHUMA notificação é enviada (envio bloqueado, ORDEM 13).
// Residual: `clientName` é declarado pelo cliente (pode ser de outra
// pessoa) — por isso nenhum envio futuro pode confiar nele sozinho.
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
