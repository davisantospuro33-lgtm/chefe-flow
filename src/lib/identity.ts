import { z } from "zod";

/**
 * Identidade multi-profissional do CHEFE FLOW — ORDEM 09.
 *
 * O modelo distingue explicitamente:
 * - `UserIdentity`: quem está autenticado (Supabase Auth).
 * - `ProfessionalIdentity`: o profissional (espaço de atendimento).
 * - `OrganizationIdentity`: o estabelecimento, quando aplicável.
 * - `ProfessionalMembership`: o vínculo entre usuário e profissional.
 * - `AccessContext`: o contexto validado de autorização.
 *
 * Nenhum identificador vindo do navegador é, por si só, autorização: o
 * servidor resolve o contexto a partir da sessão validada e dos vínculos
 * armazenados (ver `src/lib/authorization.ts` e `src/lib/auth.server.ts`).
 */

// ---------------------------------------------------------------------------
// Papéis e permissões
// ---------------------------------------------------------------------------

export const ProfessionalRoleSchema = z.enum(["owner", "manager", "staff"]);
export type ProfessionalRole = z.infer<typeof ProfessionalRoleSchema>;

export type Permission =
  | "professional:read"
  | "professional:manage"
  | "services:manage"
  | "schedule:manage"
  | "queue:operate"
  | "content:manage"
  | "members:manage"
  | "settings:manage";

/** Permissões por papel (menor privilégio: staff opera, não gerencia). */
export const ROLE_PERMISSIONS: Record<ProfessionalRole, Permission[]> = {
  owner: [
    "professional:read",
    "professional:manage",
    "services:manage",
    "schedule:manage",
    "queue:operate",
    "content:manage",
    "members:manage",
    "settings:manage",
  ],
  manager: [
    "professional:read",
    "services:manage",
    "schedule:manage",
    "queue:operate",
    "content:manage",
    "settings:manage",
  ],
  staff: ["professional:read", "schedule:manage", "queue:operate"],
};

// ---------------------------------------------------------------------------
// Identidades
// ---------------------------------------------------------------------------

export const UserIdentitySchema = z.object({
  /** `sub` do JWT validado pelo servidor (nunca escolhido pelo cliente). */
  id: z.string().uuid(),
  email: z.string().email().nullable(),
});
export type UserIdentity = z.infer<typeof UserIdentitySchema>;

export const ProfessionalIdentitySchema = z.object({
  id: z.string().uuid(),
  /** Dono do espaço (auth.users). O dono é membro `owner` por definição. */
  ownerId: z.string().uuid(),
  displayName: z.string().min(1).max(120),
  /** Identificador público único da vitrine (ex.: "barbearia-do-joao"). */
  slug: z.string().min(1).max(120),
  city: z.string().max(120).nullable(),
  /** Estabelecimento ao qual o profissional pertence, quando aplicável. */
  organizationId: z.string().uuid().nullable(),
  isPublished: z.boolean(),
});
export type ProfessionalIdentity = z.infer<typeof ProfessionalIdentitySchema>;

export const OrganizationIdentitySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120),
});
export type OrganizationIdentity = z.infer<typeof OrganizationIdentitySchema>;

export const ProfessionalMembershipSchema = z.object({
  professionalId: z.string().uuid(),
  userId: z.string().uuid(),
  role: ProfessionalRoleSchema,
  organizationId: z.string().uuid().nullable(),
  createdAt: z.string(),
});
export type ProfessionalMembership = z.infer<typeof ProfessionalMembershipSchema>;

// ---------------------------------------------------------------------------
// Contexto de acesso (resultado da resolução no servidor)
// ---------------------------------------------------------------------------

export type AccessStatus = "anonymous" | "authenticated_no_membership" | "member" | "inconsistent";

export interface AccessContext {
  status: AccessStatus;
  /** Nulo quando não há sessão validada. */
  user: UserIdentity | null;
  /** Vínculos do usuário, resolvidos no servidor. */
  memberships: ProfessionalMembership[];
  /** Profissional ativo neste contexto (validado contra os vínculos). */
  activeProfessionalId: string | null;
  activeRole: ProfessionalRole | null;
}

export const ANONYMOUS_CONTEXT: AccessContext = {
  status: "anonymous",
  user: null,
  memberships: [],
  activeProfessionalId: null,
  activeRole: null,
};

/**
 * Resolve o contexto de acesso a partir de uma identidade JÁ VALIDADA pelo
 * servidor e dos vínculos armazenados. Função pura — sem I/O, sem confiança
 * em dados do cliente.
 *
 * - Sem usuário: `anonymous`.
 * - Usuário sem vínculos: `authenticated_no_membership`.
 * - Com vínculos: `member`, com o profissional ativo validado.
 * - Vínculo com `userId` diferente do usuário ou `professionalId` pedido sem
 *   vínculo correspondente: `inconsistent` (nunca concede acesso).
 */
export function resolveAccessContext(
  user: UserIdentity | null,
  memberships: ProfessionalMembership[],
  requestedProfessionalId?: string | null,
): AccessContext {
  if (!user) return { ...ANONYMOUS_CONTEXT };

  // Vínculo que não pertence ao usuário é inconsistência, não acesso.
  const own = memberships.filter((m) => m.userId === user.id);
  if (own.length !== memberships.length) {
    return {
      status: "inconsistent",
      user,
      memberships: own,
      activeProfessionalId: null,
      activeRole: null,
    };
  }

  if (own.length === 0) {
    return {
      status: "authenticated_no_membership",
      user,
      memberships: [],
      activeProfessionalId: null,
      activeRole: null,
    };
  }

  const requested = requestedProfessionalId
    ? own.find((m) => m.professionalId === requestedProfessionalId)
    : undefined;

  // Profissional pedido sem vínculo: contexto inconsistente, sem acesso.
  if (requestedProfessionalId && !requested) {
    return {
      status: "inconsistent",
      user,
      memberships: own,
      activeProfessionalId: null,
      activeRole: null,
    };
  }

  const active = requested ?? own[0];
  return {
    status: "member",
    user,
    memberships: own,
    activeProfessionalId: active.professionalId,
    activeRole: active.role,
  };
}

/** Papel do usuário no profissional informado (nulo sem vínculo). */
export function roleFor(context: AccessContext, professionalId: string): ProfessionalRole | null {
  const membership = context.memberships.find((m) => m.professionalId === professionalId);
  return membership?.role ?? null;
}

/** Verdadeiro quando o contexto concede a permissão naquele profissional. */
export function hasPermission(
  context: AccessContext,
  permission: Permission,
  professionalId?: string | null,
): boolean {
  const target = professionalId ?? context.activeProfessionalId;
  if (!target) return false;
  const role = roleFor(context, target);
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}
