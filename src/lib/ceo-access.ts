/**
 * Acesso do CEO — ORDEM 11.
 *
 * Duas identidades, uma pessoa, permissões separadas:
 * - PLATFORM_OWNER: governa a plataforma inteira (Laboratório /ceo).
 * - PROFESSIONAL_OWNER: governa o próprio negócio (painel /painel).
 *
 * Regras estruturais:
 * - Ser profissional NÃO concede privilégio global.
 * - Ser o primeiro cadastro NÃO concede privilégio global.
 * - A identidade global é reconhecida SOMENTE no servidor, comparando o
 *   user id da sessão validada com o owner configurado no servidor
 *   (variável `CEO_CHEFE_OWNER_USER_ID`). Nome, e-mail, PIN, localStorage,
 *   parâmetro de URL ou role do navegador NUNCA provam nada.
 * - Sem owner configurado → OWNER_NOT_CONFIGURED: acesso administrativo
 *   bloqueado, sem inventar credencial nem escolher conta por suposição.
 */

export type PlatformRole = "platform_owner" | "none";

export type CeoAccessStatus = "owner" | "not_owner" | "no_session" | "owner_not_configured";

export interface CeoAccess {
  status: CeoAccessStatus;
  /** User id da sessão validada (nunca confiado do navegador). */
  userId: string | null;
  platformRole: PlatformRole;
}

/**
 * Resolve o acesso do CEO a partir do user id JÁ VALIDADO no servidor e do
 * owner configurado no servidor (ou nulo quando não configurado).
 */
export function resolveCeoAccess(
  userId: string | null,
  ownerUserId: string | null | undefined,
): CeoAccess {
  if (!userId) {
    return { status: "no_session", userId: null, platformRole: "none" };
  }
  if (!ownerUserId) {
    return { status: "owner_not_configured", userId, platformRole: "none" };
  }
  if (userId === ownerUserId) {
    return { status: "owner", userId, platformRole: "platform_owner" };
  }
  return { status: "not_owner", userId, platformRole: "none" };
}

export function canAccessLab(access: CeoAccess): boolean {
  return access.status === "owner";
}

/**
 * Separação CEO/profissional: o acesso de plataforma NÃO carrega contexto
 * profissional. Um PLATFORM_OWNER sem vínculo profissional vê o painel como
 * sem-vínculo (o gate profissional decide), e um profissional sem o papel
 * global não entra no Laboratório.
 */
export function ceoHasNoProfessionalContext(access: CeoAccess): boolean {
  return access.platformRole === "platform_owner";
}
