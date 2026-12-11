import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DeleteByIdSchema } from "./operational-delete";

/**
 * Aceite de solicitação pendente — BLOQUEADO (ORDEM 14 §4).
 *
 * O fluxo legado (`aceitarPendente` no store) fazia insert em
 * `chefe_queue` + delete em `chefe_pendentes` direto com a chave
 * anônima, sem nenhuma autorização no servidor. A operação é
 * privilegiada (decide quem entra na fila) E destrutiva (apaga a
 * solicitação). Pelas mesmas razões da ORDEM 14 §3 — sem
 * `professional_id` nas tabelas, sem membership no remoto, sem como
 * provar no servidor que o registro pertence ao profissional do ator —
 * o aceite está BLOQUEADO até a identidade por profissional existir.
 *
 * Reativação: mesmas condições das exclusões (ver
 * `operational-delete.functions.ts`): migration de identidade →
 * `professional_id` + backfill → membership validada → verificação de
 * dono no insert E no delete, em uma única server function (nunca
 * insert + delete separados no cliente).
 */
export const acceptPendingRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    throw new Error(
      "FEATURE_DISABLED: aceite de pendente bloqueado até a identidade por profissional (ORDEM 14 §4).",
    );
  });
