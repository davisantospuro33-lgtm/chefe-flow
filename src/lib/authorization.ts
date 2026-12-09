import { hasPermission, type AccessContext, type Permission } from "./identity";

/**
 * Camada central de autorização — ORDEM 09.
 *
 * Separada da autenticação: a autenticação diz QUEM é o usuário (sessão
 * validada no servidor); a autorização diz O QUE ele pode fazer, em QUAL
 * profissional, a partir dos vínculos resolvidos.
 *
 * Regras:
 * - Nada é autorizado por identificador enviado pelo navegador: o
 *   `professionalId` pedido só vale se existir vínculo correspondente.
 * - Negação é explícita e segura: `{ allowed: false, code, message }`.
 * - Mensagens de erro não revelam se o profissional existe ou quem são os
 *   membros dele (não vazar existência).
 */

export type AuthorizationErrorCode =
  | "UNAUTHENTICATED"
  | "NO_MEMBERSHIP"
  | "FORBIDDEN"
  | "INCONSISTENT_CONTEXT"
  | "NOT_CONFIGURED"
  | "SESSION_EXPIRED";

export type AuthorizationDecision =
  | { allowed: true }
  | { allowed: false; code: AuthorizationErrorCode; message: string };

const DENY = (code: AuthorizationErrorCode, message: string): AuthorizationDecision => ({
  allowed: false,
  code,
  message,
});

/** Decisão de rota: o que o estado do contexto permite alcançar. */
export function authorizeRouteAccess(
  context: AccessContext,
  route: { requiresAuth: boolean; requiresMembership: boolean },
): AuthorizationDecision {
  if (context.status === "inconsistent") {
    return DENY("INCONSISTENT_CONTEXT", "Contexto de acesso inconsistente. Faça login novamente.");
  }
  if (route.requiresAuth && context.status === "anonymous") {
    return DENY("UNAUTHENTICATED", "É preciso entrar com uma conta profissional.");
  }
  if (route.requiresMembership && context.status === "authenticated_no_membership") {
    return DENY("NO_MEMBERSHIP", "Sua conta não tem vínculo com nenhum profissional.");
  }
  return { allowed: true };
}

export interface OperationRequest {
  /** Profissional alvo — validado contra os vínculos, nunca confiado. */
  professionalId: string;
  permission: Permission;
}

/** Decisão de operação privada em um profissional específico. */
export function authorizeOperation(
  context: AccessContext,
  request: OperationRequest,
): AuthorizationDecision {
  if (context.status === "anonymous") {
    return DENY("UNAUTHENTICATED", "É preciso entrar com uma conta profissional.");
  }
  if (context.status === "inconsistent") {
    return DENY("INCONSISTENT_CONTEXT", "Contexto de acesso inconsistente. Faça login novamente.");
  }
  if (context.status === "authenticated_no_membership") {
    return DENY("NO_MEMBERSHIP", "Sua conta não tem vínculo com nenhum profissional.");
  }
  if (!hasPermission(context, request.permission, request.professionalId)) {
    return DENY("FORBIDDEN", "Você não tem permissão para esta operação neste profissional.");
  }
  return { allowed: true };
}

/** Acesso a uma organização: só vale com vínculo a profissional dela. */
export function authorizeOrganizationAccess(
  context: AccessContext,
  organizationId: string,
): AuthorizationDecision {
  if (context.status === "anonymous") {
    return DENY("UNAUTHENTICATED", "É preciso entrar com uma conta profissional.");
  }
  if (context.status === "inconsistent") {
    return DENY("INCONSISTENT_CONTEXT", "Contexto de acesso inconsistente. Faça login novamente.");
  }
  const belongs = context.memberships.some((m) => m.organizationId === organizationId);
  if (!belongs) {
    return DENY("FORBIDDEN", "Você não pertence a esta organização.");
  }
  return { allowed: true };
}

/**
 * Verificação de carga pública: nenhum campo privado pode sair na resposta
 * pública. Lista de chaves proibidas (telefone, e-mail, segredos, internos).
 */
const PRIVATE_KEYS = new Set([
  "phone",
  "telefone",
  "email",
  "password",
  "secret",
  "serviceRoleKey",
  "ownerId",
  "userId",
  "internalNote",
]);

export function authorizePublicPayload(payload: unknown): AuthorizationDecision {
  const leaked: string[] = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        if (PRIVATE_KEYS.has(key)) leaked.push(key);
        else walk(child);
      }
    }
  };
  walk(payload);
  if (leaked.length > 0) {
    return DENY(
      "FORBIDDEN",
      `Resposta pública exporia campos privados: ${[...new Set(leaked)].join(", ")}.`,
    );
  }
  return { allowed: true };
}
