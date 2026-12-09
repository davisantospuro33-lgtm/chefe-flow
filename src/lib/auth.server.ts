import { resolveAccessContext, type AccessContext, type UserIdentity } from "./identity";
import { MembershipNotConfiguredError, type MembershipProvider } from "./membership";
import type { AuthorizationErrorCode } from "./authorization";

// Server-only: carregado por import dinâmico dentro de createServerFn
// handlers (mesmo padrão de chefe-auth.server.ts). Nunca importar no
// top-level de *.functions.ts ou rotas.

export class AuthContextError extends Error {
  readonly code: AuthorizationErrorCode;

  constructor(code: AuthorizationErrorCode, message: string) {
    super(message);
    this.name = "AuthContextError";
    this.code = code;
  }
}

/**
 * Resolve o AccessContext de um usuário JÁ VALIDADO pelo middleware
 * `requireSupabaseAuth` (JWT verificado no servidor via getClaims).
 *
 * - Tabela de vínculos ausente → NOT_CONFIGURED (infraestrutura pendente,
 *   nunca "sem vínculo").
 * - Demais falhas de consulta → erro genérico (sem vazar detalhe de banco).
 */
export async function resolveAccessContextForUser(
  user: UserIdentity,
  provider: MembershipProvider,
  requestedProfessionalId?: string | null,
): Promise<AccessContext> {
  let memberships;
  try {
    memberships = await provider.listMemberships(user.id);
  } catch (error) {
    if (error instanceof MembershipNotConfiguredError) {
      throw new AuthContextError(
        "NOT_CONFIGURED",
        "Vínculos profissionais ainda não instalados no banco. " +
          "A migração de identidade está preparada, mas não aplicada.",
      );
    }
    throw new AuthContextError(
      "FORBIDDEN",
      "Não foi possível resolver seus vínculos profissionais.",
    );
  }
  return resolveAccessContext(user, memberships, requestedProfessionalId);
}
