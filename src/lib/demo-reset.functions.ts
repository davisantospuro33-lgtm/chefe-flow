import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { authorizeDemoReset } from "./demo-reset-auth";
import { executeSequentialReset, type DemoResetAdmin } from "./demo-reset-sequential";
import type { ServerAuditAdmin } from "./server-audit";

/**
 * Reset da demo via servidor — ORDEM 12 (§4) + ORDEM 13 (§3).
 *
 * Autorização (ORDEM 12): sessão Supabase validada (middleware) +
 * sessão profissional PIN validada + `{ confirmed: true }` + ambiente
 * não-produção (servidor). Sem autorização, nada é executado.
 *
 * Consistência (ORDEM 13 §3): o reset tenta primeiro o RPC transacional
 * `public.chefe_demo_reset()` (migration candidata
 * 20261211000000_demo_reset_rpc_candidate.sql — UMA transação, atômico,
 * idempotente). Se o RPC ainda não existe no banco (não aplicado), cai para
 * o caminho sequencial fail-fast (não atômico — o retorno declara
 * `atomic: false`). Nenhuma confirmação de sucesso é dada antes de todas
 * as etapas concluírem.
 */
function isFunctionNotFoundError(error: { code?: string; message?: string }): boolean {
  // Só o código PGRST202 ("Could not find the function") prova que o RPC
  // não existe. Um "not found" genérico na mensagem NÃO basta: um erro
  // interno do RPC (ex.: tabela ausente) poderia conter essas palavras e
  // seria mascarado como "função inexistente" — o fallback sequencial
  // esconderia a falha real. Erro diferente de função inexistente joga.
  if (error.code === "PGRST202") return true;
  const msg = error.message ?? "";
  return msg.includes("chefe_demo_reset") && /Could not find the function/i.test(msg);
}

export const requestDemoReset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ confirmed: z.literal(true) }).parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireChefeSession } = await import("./chefe-auth.server");
    const hasPinSession = (() => {
      try {
        requireChefeSession();
        return true;
      } catch {
        return false;
      }
    })();

    const check = authorizeDemoReset({
      hasSupabaseSession: true, // o middleware já validou a sessão.
      hasPinSession,
      confirmed: true, // o validador já exigiu literal true.
      isProd: process.env.NODE_ENV === "production",
    });
    if (!check.allowed) throw new Error(check.reason);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Caminho atômico (quando a migration candidata estiver aplicada).
    // O cast é necessário porque o RPC ainda não existe nos tipos gerados
    // (a função só passa a existir quando a migration for aplicada).
    const rpc = await (
      supabaseAdmin.rpc as unknown as (fn: string) => Promise<{
        data: { ok: boolean; state: number; status: number; queue: number } | null;
        error: { code?: string; message?: string } | null;
      }>
    )("chefe_demo_reset");
    if (!rpc.error && rpc.data) {
      // Auditoria server-side (best-effort): a trilha só é persistente
      // quando a migration candidata existir; a falha dela não falha o reset.
      const { recordServerAudit } = await import("./server-audit");
      await recordServerAudit(supabaseAdmin as unknown as ServerAuditAdmin, {
        actorId: context.userId,
        action: "demo.reset",
        resourceType: "demo",
        result: "ok",
        detail: "atomic:true",
      });
      return { ok: true as const, atomic: true as const, steps: rpc.data };
    }
    if (!rpc.error) {
      throw new Error("resetDemo falhou no RPC: resposta vazia.");
    }
    if (!isFunctionNotFoundError(rpc.error)) {
      throw new Error(`resetDemo falhou no RPC: ${rpc.error.message}`);
    }

    // Fallback: sequencial fail-fast (não atômico — declarado no retorno).
    // O cast é estrutural: o cliente admin expõe from/update/upsert/delete
    // com as mesmas formas usadas pela função (o teste usa um falso).
    const sequential = await executeSequentialReset(supabaseAdmin as unknown as DemoResetAdmin);
    const { recordServerAudit } = await import("./server-audit");
    await recordServerAudit(supabaseAdmin as unknown as ServerAuditAdmin, {
      actorId: context.userId,
      action: "demo.reset",
      resourceType: "demo",
      result: "ok",
      detail: "atomic:false",
    });
    return { ok: true as const, atomic: false as const, steps: sequential.steps };
  });
