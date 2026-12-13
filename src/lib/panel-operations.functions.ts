import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { RateLimiter } from "./rate-limit";
import {
  authorizePanelOperation,
  buildMediaPath,
  canResolvePublicly,
  CreateHighlightSchema,
  highlightMediaRow,
  IdSchema,
  MEDIA_VISIBILITY,
  mediaUrlTtlSeconds,
  nextExtraMinutes,
  nextPresencial,
  nextStage,
  portfolioMediaRow,
  profileMediaColumn,
  profilePatchToRow,
  ProfilePatchSchema,
  PUBLIC_MEDIA_URL_TTL_SECONDS,
  RegisterMediaSchema,
  ReorderQueueSchema,
  MediaUploadRequestSchema,
  ResolveMediaUrlsSchema,
  SetPessoasSchema,
  SetStatusSchema,
  storyMediaRow,
  stripSignedMediaUrls,
  SubscribePushSchema,
  validateReorderSet,
  type MediaFolder,
} from "./panel-operations";
import type { ServerAuditAdmin } from "./server-audit";

/**
 * Operações do painel via servidor — ORDEM 15 (§4/§7).
 *
 * Até a ORDEM 14, `chefe-store.ts` escrevia DIRETO com a chave anônima:
 * status, lotação, contadores, etapa, fila, agenda, perfil e mídia. A
 * trava do PIN existia só na interface — qualquer visitante com a chave
 * pública (que está no bundle) operava o painel pelo console.
 *
 * Agora cada escrita passa pelo servidor com dupla sessão
 * (`requireSupabaseAuth` + sessão PIN via `requireChefeSession`), validação
 * Zod e alvo fixo no servidor. O cliente nunca dita contadores (o servidor
 * lê o valor atual e calcula o próximo) nem escolhe o alvo (singleton id 1,
 * ou linha cuja existência é verificada antes da escrita).
 *
 * O QUE ISTO NÃO É: autorização por profissional. Não há membership (a
 * migration de identidade não foi aplicada) e o PIN é uma credencial
 * compartilhada fraca (V-01/V-02). A dupla sessão é a melhor barreira que
 * o sistema atual pode expressar. A autorização por profissional real
 * exige migration + membership + checagem de propriedade — até lá, as
 * operações destrutivas seguem BLOQUEADAS (ORDEM 14) e estas operações
 * não destrutivas carregam o residual declarado em
 * docs/CEO_CHEFE_OPERATIONAL_SECURITY_MATRIX.md.
 *
 * Auditoria: cada operação registra `panel.<op>` via `recordServerAudit`
 * (best-effort; a tabela só existe após a migration candidata — a falha
 * dela não falha a operação).
 */

const MEDIA_BUCKET = "chefe-media";

const pushLimiter = new RateLimiter({ limit: 10, windowMs: 60_000 });
const mediaResolveLimiter = new RateLimiter({ limit: 120, windowMs: 60_000 });

async function panelAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function recordPanelAudit(
  admin: Awaited<ReturnType<typeof panelAdmin>>,
  actorId: string,
  action: string,
  detail?: string,
) {
  const { recordServerAudit } = await import("./server-audit");
  await recordServerAudit(admin as unknown as ServerAuditAdmin, {
    actorId,
    action,
    resourceType: "panel",
    result: "ok",
    detail,
  });
}

/** Checagem da sessão PIN no servidor (mesmo padrão de `requestDemoReset`). */
async function hasPinSession(): Promise<boolean> {
  try {
    const { requireChefeSession } = await import("./chefe-auth.server");
    requireChefeSession();
    return true;
  } catch {
    return false;
  }
}

async function requirePanelSession(): Promise<void> {
  const check = authorizePanelOperation({
    hasSupabaseSession: true, // o middleware já validou a sessão.
    hasPinSession: await hasPinSession(),
  });
  if (!check.allowed) throw new Error(check.reason);
}

type StateRow = {
  status?: string | null;
  stage?: number | null;
  extra_minutes?: number | null;
  presencial_count?: number | null;
};

async function readState(admin: Awaited<ReturnType<typeof panelAdmin>>): Promise<StateRow> {
  const { data, error } = await admin
    .from("chefe_state")
    .select("status,stage,extra_minutes,presencial_count")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) {
    throw new Error("não foi possível ler o estado operacional.");
  }
  return data as StateRow;
}

export const setPanelStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SetStatusSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { error } = await admin.from("chefe_state").update({ status: data.status }).eq("id", 1);
    if (error) throw new Error(`não foi possível mudar o status: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.setStatus", data.status);
    return { status: data.status };
  });

export const setPessoasNoSalao = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SetPessoasSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { error } = await admin
      .from("chefe_status_salao")
      .upsert({ id: 1, pessoas_no_salao: data.count });
    if (error) throw new Error(`não foi possível atualizar a lotação: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.setPessoasNoSalao", String(data.count));
    return { count: data.count };
  });

export const incPresencial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const state = await readState(admin);
    const next = nextPresencial(state.presencial_count ?? 0, "inc");
    const { error } = await admin
      .from("chefe_state")
      .update({ presencial_count: next })
      .eq("id", 1);
    if (error) throw new Error(`não foi possível registrar a presença: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.incPresencial", String(next));
    return { count: next };
  });

export const decPresencial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const state = await readState(admin);
    const next = nextPresencial(state.presencial_count ?? 0, "dec");
    const { error } = await admin
      .from("chefe_state")
      .update({ presencial_count: next })
      .eq("id", 1);
    if (error) throw new Error(`não foi possível registrar a saída: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.decPresencial", String(next));
    return { count: next };
  });

export const startCut = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const state = await readState(admin);
    const next = nextStage(state.stage ?? 0);
    const { error } = await admin.from("chefe_state").update({ stage: next }).eq("id", 1);
    if (error) throw new Error(`não foi possível iniciar o atendimento: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.startCut", String(next));
    return { stage: next };
  });

export const addTenMinutes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const state = await readState(admin);
    const next = nextExtraMinutes(state.extra_minutes ?? 0);
    const { error } = await admin.from("chefe_state").update({ extra_minutes: next }).eq("id", 1);
    if (error) throw new Error(`não foi possível acrescentar tempo: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.addTenMinutes", String(next));
    return { extraMinutes: next };
  });

export const reorderQueue = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ReorderQueueSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { data: rows, error: readError } = await admin
      .from("chefe_queue")
      .select("id")
      .order("position");
    if (readError || !rows) {
      throw new Error("não foi possível ler a fila para reordenar.");
    }
    const currentIds = (rows as { id: string }[]).map((r) => r.id);
    const check = validateReorderSet(currentIds, data.ids);
    if (!check.ok) throw new Error(check.reason);
    for (let i = 0; i < data.ids.length; i++) {
      const { error } = await admin
        .from("chefe_queue")
        .update({ position: i + 1 })
        .eq("id", data.ids[i]!);
      if (error) {
        throw new Error(`não foi possível reordenar a fila: ${error.message}`);
      }
    }
    await recordPanelAudit(
      admin,
      context.userId,
      "panel.reorderQueue",
      `${data.ids.length} entradas`,
    );
    return { count: data.ids.length };
  });

export const confirmAgenda = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => IdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { data: row, error: readError } = await admin
      .from("chefe_agenda")
      .select("id")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !row) throw new Error("reserva não encontrada.");
    const { error } = await admin
      .from("chefe_agenda")
      .update({ status: "confirmado" })
      .eq("id", data.id);
    if (error) throw new Error(`não foi possível confirmar a reserva: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.confirmAgenda", data.id);
    return { id: data.id };
  });

export const markAgendaNotified = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => IdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { data: row, error: readError } = await admin
      .from("chefe_agenda")
      .select("id")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !row) throw new Error("reserva não encontrada.");
    const { error } = await admin
      .from("chefe_agenda")
      .update({ notified_leave: true })
      .eq("id", data.id);
    if (error) throw new Error(`não foi possível marcar o aviso: ${error.message}`);
    await recordPanelAudit(admin, context.userId, "panel.markAgendaNotified", data.id);
    return { id: data.id };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ProfilePatchSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    // ORDEM 16 (§2): URL assinada do nosso bucket nunca é persistida de
    // volta pelo formulário — foto só muda via registerMediaEntry.
    const patch = stripSignedMediaUrls(data);
    const row = profilePatchToRow(patch);
    if (Object.keys(row).length === 0) {
      return { ok: true as const };
    }
    const { error } = await admin
      .from("chefe_profile")
      .upsert({ id: 1, ...row } as Database["public"]["Tables"]["chefe_profile"]["Insert"]);
    if (error) throw new Error(`não foi possível atualizar o perfil: ${error.message}`);
    await recordPanelAudit(
      admin,
      context.userId,
      "panel.updateProfile",
      Object.keys(row).join(","),
    );
    return { ok: true as const };
  });

export const createHighlight = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => CreateHighlightSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const { data: rows, error: readError } = await admin.from("chefe_highlights").select("id");
    if (readError || !rows) {
      throw new Error("não foi possível criar o destaque.");
    }
    const { data: row, error } = await admin
      .from("chefe_highlights")
      .insert({
        title: data.title,
        cover_image: null,
        story_ids: [],
        order_index: rows.length,
      })
      .select("id")
      .maybeSingle();
    if (error || !row) {
      throw new Error(`não foi possível criar o destaque: ${error?.message ?? "sem retorno"}`);
    }
    await recordPanelAudit(admin, context.userId, "panel.createHighlight", row.id as string);
    return { id: row.id as string };
  });

/**
 * `saveReview` e `saveHighlight` — BLOQUEADAS (ORDEM 15 §4).
 *
 * Nenhuma das duas tem chamador na aplicação (só o método do store, sem
 * uso em `.tsx`). `saveReview` inseria/atualizava avaliações direto com a
 * chave anônima — qualquer visitante criava avaliações falsas pelo
 * console. Não há por que manter uma escrita privilegiada sem uso: se um
 * fluxo real de avaliação/destaque for criado, ele passa pela migração
 * completa (server fn + validação + autorização), não pela reativação
 * desta escrita direta.
 */
const SAVE_BLOCKED =
  "FEATURE_DISABLED: operação bloqueada por não ter chamador na aplicação e não ter autorização por profissional (ORDEM 15 §4).";

export const saveReviewRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    throw new Error(`${SAVE_BLOCKED} Operação: saveReview (chefe_reviews).`);
  });

export const saveHighlightRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    throw new Error(`${SAVE_BLOCKED} Operação: saveHighlight (chefe_highlights).`);
  });

// ---------------------------------------------------------------------------
// Mídia (§7): o servidor emite a URL assinada de upload e registra a linha.
// O cliente nunca escolhe o caminho, o tipo além do declarado ou o alvo.
// ---------------------------------------------------------------------------

export const requestMediaUpload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => MediaUploadRequestSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    const path = buildMediaPath(data.folder as MediaFolder, data.ext);
    const { data: signed, error } = await admin.storage
      .from(MEDIA_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !signed?.token || !signed?.signedUrl) {
      throw new Error(`não foi possível preparar o upload: ${error?.message ?? "sem retorno"}`);
    }
    await recordPanelAudit(admin, context.userId, "panel.requestMediaUpload", path);
    return { storagePath: path, signedUrl: signed.signedUrl, token: signed.token };
  });

export const registerMediaEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => RegisterMediaSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    await requirePanelSession();
    const admin = await panelAdmin();
    // O objeto precisa existir de fato: sem isso, o cliente registraria
    // uma linha apontando para um arquivo que nunca subiu.
    const [folder, filename] = data.storagePath.split("/");
    const { data: listed, error: listError } = await admin.storage
      .from(MEDIA_BUCKET)
      .list(folder, { limit: 1, search: filename });
    if (listError || !listed || listed.length === 0) {
      throw new Error("arquivo não encontrado no Storage — faça o upload antes de registrar.");
    }
    // ORDEM 16 (§2): o banco guarda o CAMINHO do objeto, nunca uma URL
    // assinada. A URL devolvida aqui é só para exibição imediata, com
    // TTL curto por classificação (público 1 h, privado 5 min) — a
    // leitura posterior resolve o caminho via `resolveMediaUrls`.
    const visibility = MEDIA_VISIBILITY[data.kind];
    const { data: signed, error: signError } = await admin.storage
      .from(MEDIA_BUCKET)
      .createSignedUrl(data.storagePath, mediaUrlTtlSeconds(data.kind));
    if (signError || !signed?.signedUrl) {
      throw new Error(
        `não foi possível gerar a URL da mídia: ${signError?.message ?? "sem retorno"}`,
      );
    }
    const url = signed.signedUrl;
    const result = { ok: true as const, url, storagePath: data.storagePath, visibility };

    if (data.kind === "avatar" || data.kind === "workspace") {
      const column = profileMediaColumn(data.kind);
      const { error } = await admin.from("chefe_profile").upsert({
        id: 1,
        [column]: data.storagePath,
      } as Database["public"]["Tables"]["chefe_profile"]["Insert"]);
      if (error) throw new Error(`não foi possível salvar a foto: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        `panel.registerMedia:${data.kind}`,
        data.storagePath,
      );
      return result;
    }

    if (data.kind === "highlight-cover") {
      const { data: row, error: readError } = await admin
        .from("chefe_highlights")
        .select("id")
        .eq("id", data.highlightId!)
        .maybeSingle();
      if (readError || !row) throw new Error("destaque não encontrado.");
      const { error } = await admin
        .from("chefe_highlights")
        .update({ cover_image: data.storagePath })
        .eq("id", data.highlightId!);
      if (error) throw new Error(`não foi possível salvar a capa: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        "panel.registerMedia:highlight-cover",
        data.storagePath,
      );
      return result;
    }

    if (data.kind === "portfolio") {
      const { data: last } = await admin
        .from("chefe_portfolio")
        .select("position")
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await admin
        .from("chefe_portfolio")
        .insert(
          portfolioMediaRow(data.storagePath, ((last?.position as number | undefined) ?? 0) + 1),
        );
      if (error) throw new Error(`não foi possível registrar a mídia: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        "panel.registerMedia:portfolio",
        data.storagePath,
      );
      return result;
    }

    if (data.kind === "story") {
      const { error } = await admin
        .from("chefe_stories")
        .insert(storyMediaRow(data.storagePath, data.caption ?? null));
      if (error) throw new Error(`não foi possível registrar o story: ${error.message}`);
      await recordPanelAudit(admin, context.userId, "panel.registerMedia:story", data.storagePath);
      return result;
    }

    // highlight-media
    const { data: hl, error: hlError } = await admin
      .from("chefe_highlights")
      .select("id")
      .eq("id", data.highlightId!)
      .maybeSingle();
    if (hlError || !hl) throw new Error("destaque não encontrado.");
    const { data: existing } = await admin
      .from("chefe_highlight_media")
      .select("id")
      .eq("highlight_id", data.highlightId!);
    const { error } = await admin
      .from("chefe_highlight_media")
      .insert(highlightMediaRow(data.highlightId!, data.storagePath, (existing?.length ?? 0) + 1));
    if (error) throw new Error(`não foi possível registrar a mídia: ${error.message}`);
    await recordPanelAudit(
      admin,
      context.userId,
      "panel.registerMedia:highlight-media",
      data.storagePath,
    );
    return result;
  });

/**
 * Resolução de leitura de mídia pública — ORDEM 16 (§2).
 *
 * Público por desenho SOMENTE para pastas classificadas como públicas
 * (vitrine): o caminho é validado por formato e classificação antes de
 * assinar, e a assinatura dura 1 hora. Pasta privada, caminho malformado
 * ou traversal são recusados sem tocar o Storage — conteúdo privado,
 * quando existir, terá rota autenticada própria, nunca esta.
 *
 * Residual declarado: assinar não verifica existência do objeto (o
 * Storage assina caminho inexistente; a URL responde 404 no uso). O
 * caminho contém uuid v4 não adivinhável; quem já conhece o caminho de
 * um conteúdo público pode obter uma URL de 1 h — é o mesmo acesso que
 * a vitrine oferece. Rate limit por IP limita abuso do oráculo.
 */
export const resolveMediaUrls = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ResolveMediaUrlsSchema.parse(input))
  .handler(async ({ data }) => {
    const forwarded = getRequestHeaders().get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    const check = mediaResolveLimiter.check(`media:${ip}`);
    if (!check.allowed) {
      throw new Error("Muitas requisições de mídia. Aguarde alguns instantes.");
    }
    const paths = [...new Set(data.paths)];
    const refused = paths.filter((p) => !canResolvePublicly(p));
    if (refused.length > 0) {
      throw new Error("caminho de mídia inválido ou não público.");
    }
    const admin = await panelAdmin();
    const { data: signed, error } = await admin.storage
      .from(MEDIA_BUCKET)
      .createSignedUrls(paths, PUBLIC_MEDIA_URL_TTL_SECONDS);
    if (error || !signed) {
      throw new Error(`não foi possível resolver a mídia: ${error?.message ?? "sem retorno"}`);
    }
    const urls: Record<string, string> = {};
    for (const entry of signed) {
      if (entry.path && entry.signedUrl && !entry.error) {
        urls[entry.path] = entry.signedUrl;
      }
    }
    return { urls, ttlSeconds: PUBLIC_MEDIA_URL_TTL_SECONDS };
  });

// ---------------------------------------------------------------------------
// Push (§5 ORDEM 16): inscrição PÚBLICA por desenho — validação strict +
// rate limit, nunca sessão. O cliente não escolhe associação
// (professional_id/user_id injetados são rejeitados); a associação
// futura é derivada no servidor do contexto validado — candidata em
// supabase/migrations/20261213000002_push_association_candidate.sql.
// A policy RLS candidata exige `professional_id is not null` +
// profissional publicado: enquanto a associação não existir, aplicar a
// candidata RLS quebra esta inscrição — dependência registrada em
// docs/RLS_CLOSURE_PLAN.md (passo 5 da sequência). Nenhuma notificação
// é enviada hoje (envio bloqueado, ORDEM 13).
// ---------------------------------------------------------------------------

export const subscribePush = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SubscribePushSchema.parse(input))
  .handler(async ({ data }) => {
    const forwarded = getRequestHeaders().get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    const check = pushLimiter.check(`push:${ip}`);
    if (!check.allowed) {
      throw new Error("Muitas inscrições. Aguarde alguns instantes e tente novamente.");
    }
    const admin = await panelAdmin();
    const { error } = await admin.from("chefe_push_subscriptions").upsert(
      {
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        client_name: data.clientName ?? null,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(`não foi possível inscrever para notificações: ${error.message}`);
    return { ok: true as const };
  });
