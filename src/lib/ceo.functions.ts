import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveCeoAccess, type CeoAccess } from "./ceo-access";

export type CeoAccessResult =
  | { ok: true; access: CeoAccess }
  | {
      ok: false;
      code: "OWNER_NOT_CONFIGURED" | "NOT_OWNER";
      message: string;
    };

/**
 * Acesso ao Laboratório — ORDEM 11.
 *
 * O owner é reconhecido SOMENTE no servidor: o user id vem da sessão
 * validada pelo middleware (`requireSupabaseAuth`, via getClaims) e é
 * comparado com `CEO_CHEFE_OWNER_USER_ID` (variável de ambiente do
 * servidor, nunca enviada ao navegador).
 *
 * Sem a variável → OWNER_NOT_CONFIGURED (acesso bloqueado, sem inventar
 * credencial). Sessão ausente/inválida → o middleware lança Unauthorized.
 */
export const getCeoAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CeoAccessResult> => {
    const ownerUserId = process.env.CEO_CHEFE_OWNER_USER_ID ?? null;
    const access = resolveCeoAccess(context.userId, ownerUserId);
    if (access.status === "owner") {
      return { ok: true, access };
    }
    if (access.status === "owner_not_configured") {
      return {
        ok: false,
        code: "OWNER_NOT_CONFIGURED",
        message:
          "O proprietário da plataforma ainda não foi configurado no servidor (CEO_CHEFE_OWNER_USER_ID). Acesso administrativo bloqueado.",
      };
    }
    return {
      ok: false,
      code: "NOT_OWNER",
      message: "Esta conta não tem acesso administrativo à plataforma.",
    };
  });
