import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { authorizeDemoReset } from "./demo-reset-auth";

/**
 * Reset da demo via servidor — ORDEM 12 (§4, GATE 3).
 *
 * Antes da ORDEM 12, o reset era executado pelo cliente com a chave anônima:
 * qualquer visitante da vitrine podia abrir o console e chamar
 * `resetDemo({ confirmed: true })` para apagar a fila inteira. A
 * confirmação não era autorização.
 *
 * Agora o reset passa pelo servidor e exige:
 * 1. Sessão Supabase validada (middleware `requireSupabaseAuth`).
 * 2. Sessão profissional PIN validada (`requireChefeSession`, servidor).
 * 3. `{ confirmed: true }` (validador Zod).
 * 4. Ambiente não-produção (decidido no servidor por `NODE_ENV`).
 *
 * Ordem fail-fast: o passo destrutivo (apagar a fila) só roda depois que
 * os passos reversíveis tiveram sucesso. Se um passo falhar, a função lança
 * o erro nomeando o passo — sem executar os passos seguintes.
 *
 * Limitação: o RLS aberto (V-03) ainda permite escrita direta via
 * PostgREST com a chave anônima. Esta função fecha o caminho da
 * APLICAÇÃO; o fechamento da camada de dados depende da ordem de RLS.
 */
export const requestDemoReset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ confirmed: z.literal(true) }).parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => {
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

    const state = await supabaseAdmin
      .from("chefe_state")
      .update({ stage: 0, extra_minutes: 0, presencial_count: 0 })
      .eq("id", 1);
    if (state.error) throw new Error(`resetDemo falhou no passo estado: ${state.error.message}`);

    const status = await supabaseAdmin
      .from("chefe_status_salao")
      .upsert({ id: 1, pessoas_no_salao: 0 });
    if (status.error) throw new Error(`resetDemo falhou no passo status: ${status.error.message}`);

    const queue = await supabaseAdmin
      .from("chefe_queue")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (queue.error) throw new Error(`resetDemo falhou no passo fila: ${queue.error.message}`);

    return { ok: true as const };
  });
