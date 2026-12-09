import { describe, expect, it } from "vitest";
import { AuthContextError, resolveAccessContextForUser } from "./auth.server";
import { InMemoryMembershipProvider, MembershipNotConfiguredError } from "./membership";
import type { ProfessionalMembership, UserIdentity } from "./identity";

const USER: UserIdentity = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@exemplo.com",
};
const PROF_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const membership: ProfessionalMembership = {
  professionalId: PROF_A,
  userId: USER.id,
  role: "owner",
  organizationId: null,
  createdAt: "2026-12-09T00:00:00Z",
};

describe("resolveAccessContextForUser", () => {
  it("resolve membro com o provedor em memória", async () => {
    const ctx = await resolveAccessContextForUser(
      USER,
      new InMemoryMembershipProvider([membership]),
    );
    expect(ctx.status).toBe("member");
    expect(ctx.activeProfessionalId).toBe(PROF_A);
  });

  it("usuário sem vínculos → authenticated_no_membership", async () => {
    const ctx = await resolveAccessContextForUser(USER, new InMemoryMembershipProvider([]));
    expect(ctx.status).toBe("authenticated_no_membership");
  });

  it("profissional pedido sem vínculo → inconsistent", async () => {
    const ctx = await resolveAccessContextForUser(
      USER,
      new InMemoryMembershipProvider([membership]),
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );
    expect(ctx.status).toBe("inconsistent");
  });

  it("tabela ausente → AuthContextError NOT_CONFIGURED", async () => {
    const failing = {
      listMemberships: async () => {
        throw new MembershipNotConfiguredError();
      },
    };
    await expect(resolveAccessContextForUser(USER, failing)).rejects.toMatchObject({
      code: "NOT_CONFIGURED",
    });
    await expect(resolveAccessContextForUser(USER, failing)).rejects.toBeInstanceOf(
      AuthContextError,
    );
  });

  it("falha genérica de banco → FORBIDDEN, sem vazar detalhe", async () => {
    const failing = {
      listMemberships: async () => {
        throw new Error("permission denied for table x");
      },
    };
    await expect(resolveAccessContextForUser(USER, failing)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(resolveAccessContextForUser(USER, failing)).rejects.toThrow(
      /Não foi possível resolver/,
    );
  });
});
