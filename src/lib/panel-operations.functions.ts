import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { RateLimiter } from "./rate-limit";
import {
  authorizePanelOperation,
  buildMediaPath,
  CreateHighlightSchema,
  IdSchema,
  mediaTypeForExt,
  nextExtraMinutes,
  nextPresencial,
  nextStage,
  profilePatchToRow,
  ProfilePatchSchema,
  RegisterMediaSchema,
  ReorderQueueSchema,
  MediaUploadRequestSchema,
  SetPessoasSchema,
  SetStatusSchema,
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
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365 * 5; // 5 anos, igual ao comportamento atual.

const pushLimiter = new RateLimiter({ limit: 10, windowMs: 60_000 });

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
    const row = profilePatchToRow(data);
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
    const ext = data.storagePath.split(".").pop() ?? "jpg";
    const { data: signed, error: signError } = await admin.storage
      .from(MEDIA_BUCKET)
      .createSignedUrl(data.storagePath, SIGNED_URL_TTL_SECONDS);
    if (signError || !signed?.signedUrl) {
      throw new Error(
        `não foi possível gerar a URL da mídia: ${signError?.message ?? "sem retorno"}`,
      );
    }
    const url = signed.signedUrl;
    const mediaType = mediaTypeForExt(ext);

    if (data.kind === "avatar" || data.kind === "workspace") {
      const column = data.kind === "avatar" ? "avatar_url" : "workspace_photo_url";
      const { error } = await admin.from("chefe_profile").upsert({
        id: 1,
        [column]: url,
      } as Database["public"]["Tables"]["chefe_profile"]["Insert"]);
      if (error) throw new Error(`não foi possível salvar a foto: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        `panel.registerMedia:${data.kind}`,
        data.storagePath,
      );
      return { ok: true as const, url };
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
        .update({ cover_image: url })
        .eq("id", data.highlightId!);
      if (error) throw new Error(`não foi possível salvar a capa: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        "panel.registerMedia:highlight-cover",
        data.storagePath,
      );
      return { ok: true as const, url };
    }

    if (data.kind === "portfolio") {
      const { data: last } = await admin
        .from("chefe_portfolio")
        .select("position")
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await admin.from("chefe_portfolio").insert({
        url,
        media_type: mediaType,
        storage_path: data.storagePath,
        position: ((last?.position as number | undefined) ?? 0) + 1,
      });
      if (error) throw new Error(`não foi possível registrar a mídia: ${error.message}`);
      await recordPanelAudit(
        admin,
        context.userId,
        "panel.registerMedia:portfolio",
        data.storagePath,
      );
      return { ok: true as const, url };
    }

    if (data.kind === "story") {
      const { error } = await admin.from("chefe_stories").insert({
        media_url: url,
        media_type: mediaType,
        storage_path: data.storagePath,
        caption: data.caption ?? null,
      });
      if (error) throw new Error(`não foi possível registrar o story: ${error.message}`);
      await recordPanelAudit(admin, context.userId, "panel.registerMedia:story", data.storagePath);
      return { ok: true as const, url };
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
    const { error } = await admin.from("chefe_highlight_media").insert({
      highlight_id: data.highlightId!,
      url,
      media_type: mediaType,
      storage_path: data.storagePath,
      position: (existing?.length ?? 0) + 1,
    });
    if (error) throw new Error(`não foi possível registrar a mídia: ${error.message}`);
    await recordPanelAudit(
      admin,
      context.userId,
      "panel.registerMedia:highlight-media",
      data.storagePath,
    );
    return { ok: true as const, url };
  });

// ---------------------------------------------------------------------------
// Push (§4): inscrição pública por desenho — validação + rate limit, nunca
// sessão. O `professional_id` só existirá após a migration de identidade
// (a policy candidata exige `professional_id is not null` + profissional
// publicado — ver docs/RLS_CLOSURE_PLAN.md).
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
