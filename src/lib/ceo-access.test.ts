import { describe, expect, it } from "vitest";
import { canAccessLab, ceoHasNoProfessionalContext, resolveCeoAccess } from "./ceo-access";

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("resolveCeoAccess", () => {
  it("user id igual ao owner configurado → owner", () => {
    const access = resolveCeoAccess(OWNER, OWNER);
    expect(access.status).toBe("owner");
    expect(access.platformRole).toBe("platform_owner");
    expect(canAccessLab(access)).toBe(true);
  });

  it("outro usuário → not_owner, sem acesso ao Laboratório", () => {
    const access = resolveCeoAccess(OTHER, OWNER);
    expect(access.status).toBe("not_owner");
    expect(canAccessLab(access)).toBe(false);
  });

  it("sem sessão → no_session", () => {
    const access = resolveCeoAccess(null, OWNER);
    expect(access.status).toBe("no_session");
    expect(canAccessLab(access)).toBe(false);
  });

  it("owner não configurado no servidor → owner_not_configured (bloqueado)", () => {
    for (const missing of [null, undefined, ""]) {
      const access = resolveCeoAccess(OWNER, missing);
      expect(access.status).toBe("owner_not_configured");
      expect(canAccessLab(access)).toBe(false);
    }
  });

  it("o primeiro usuário NÃO vira dono sozinho sem owner configurado", () => {
    // Mesmo o primeiro cadastro, sem CEO_CHEFE_OWNER_USER_ID, não entra.
    expect(resolveCeoAccess(OTHER, null).status).toBe("owner_not_configured");
  });

  it("separação CEO/profissional: o acesso de plataforma não carrega contexto profissional", () => {
    const access = resolveCeoAccess(OWNER, OWNER);
    expect(ceoHasNoProfessionalContext(access)).toBe(true);
    // O papel global por si só não diz nada sobre vínculos profissionais:
    // o contexto profissional é resolvido separadamente (identity.ts).
    expect(access).not.toHaveProperty("professionalId");
    expect(access).not.toHaveProperty("memberships");
  });
});
