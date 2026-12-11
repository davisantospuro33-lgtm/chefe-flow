import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DeleteByIdSchema } from "./operational-delete";

/**
 * Exclusões operacionais via servidor — ORDEM 13 (§5).
 *
 * Antes, o store apagava registros direto com a chave anônima: qualquer
 * visitante da vitrine lia o id de uma entrada da fila (visível no
 * estado da página) e apagava a entrada de outro cliente pelo console.
 * Agora cada exclusão é uma server function distinta, com tabela FIXA
 * no código (o cliente nunca escolhe a tabela), sessão dupla
 * (Supabase Auth validada no middleware + sessão PIN no handler) e
 * validação Zod do id.
 *
 * O que continua aberto: o RLS remoto (V-03) permite escrita direta via
 * PostgREST — o fechamento da camada de dados depende da migration
 * candidata de RLS (docs/RLS_CLOSURE_PLAN.md).
 */
async function deleteById(
  table: "chefe_queue" | "chefe_agenda" | "chefe_pendentes" | "chefe_reviews",
  id: string,
) {
  const { requireChefeSession } = await import("./chefe-auth.server");
  requireChefeSession();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from(table).delete().eq("id", id);
  if (error) throw new Error(`exclusão falhou em ${table}: ${error.message}`);
  return { ok: true as const };
}

export const removeQueueEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => deleteById("chefe_queue", data.id));

export const cancelAgendaEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => deleteById("chefe_agenda", data.id));

export const rejectPendingRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => deleteById("chefe_pendentes", data.id));

export const deleteReviewEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => deleteById("chefe_reviews", data.id));
