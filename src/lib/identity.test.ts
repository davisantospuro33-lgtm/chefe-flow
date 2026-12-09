import { describe, expect, it } from "vitest";
import {
  hasPermission,
  resolveAccessContext,
  roleFor,
  type ProfessionalMembership,
  type UserIdentity,
} from "./identity";

const USER_A: UserIdentity = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@exemplo.com",
};
const USER_B: UserIdentity = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "bruno@exemplo.com",
};
const PROF_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROF_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORG_X = "00000000-0000-4000-8000-000000000001";

const membershipA: ProfessionalMembership = {
  professionalId: PROF_A,
  userId: USER_A.id,
  role: "owner",
  organizationId: ORG_X,
  createdAt: "2026-12-09T00:00:00Z",
};
const membershipB: ProfessionalMembership = {
  professionalId: PROF_B,
  userId: USER_B.id,
  role: "staff",
  organizationId: null,
  createdAt: "2026-12-09T00:00:00Z",
};

describe("resolveAccessContext", () => {
  it("sem usuário → anonymous, sem profissional ativo", () => {
    const ctx = resolveAccessContext(null, []);
    expect(ctx.status).toBe("anonymous");
    expect(ctx.activeProfessionalId).toBeNull();
    expect(ctx.user).toBeNull();
  });

  it("usuário sem vínculos → authenticated_no_membership", () => {
    const ctx = resolveAccessContext(USER_A, []);
    expect(ctx.status).toBe("authenticated_no_membership");
    expect(ctx.activeProfessionalId).toBeNull();
  });

  it("usuário com vínculo → member, profissional ativo é o vínculo", () => {
    const ctx = resolveAccessContext(USER_A, [membershipA]);
    expect(ctx.status).toBe("member");
    expect(ctx.activeProfessionalId).toBe(PROF_A);
    expect(ctx.activeRole).toBe("owner");
  });

  it("profissional pedido com vínculo → ativo é o pedido", () => {
    const other: ProfessionalMembership = {
      ...membershipA,
      professionalId: PROF_B,
      role: "manager",
    };
    const ctx = resolveAccessContext(USER_A, [membershipA, other], PROF_B);
    expect(ctx.status).toBe("member");
    expect(ctx.activeProfessionalId).toBe(PROF_B);
    expect(ctx.activeRole).toBe("manager");
  });

  it("profissional pedido sem vínculo → inconsistent, sem acesso", () => {
    const ctx = resolveAccessContext(USER_A, [membershipA], PROF_B);
    expect(ctx.status).toBe("inconsistent");
    expect(ctx.activeProfessionalId).toBeNull();
  });

  it("vínculo de outro usuário na lista → inconsistent", () => {
    const ctx = resolveAccessContext(USER_A, [membershipA, membershipB]);
    expect(ctx.status).toBe("inconsistent");
    expect(ctx.memberships).toEqual([membershipA]);
  });
});

describe("roleFor e hasPermission", () => {
  it("owner tem todas as permissões; staff só opera", () => {
    const ownerCtx = resolveAccessContext(USER_A, [membershipA]);
    expect(hasPermission(ownerCtx, "members:manage", PROF_A)).toBe(true);
    expect(hasPermission(ownerCtx, "queue:operate", PROF_A)).toBe(true);

    const staffCtx = resolveAccessContext(USER_B, [membershipB]);
    expect(hasPermission(staffCtx, "queue:operate", PROF_B)).toBe(true);
    expect(hasPermission(staffCtx, "services:manage", PROF_B)).toBe(false);
    expect(hasPermission(staffCtx, "members:manage", PROF_B)).toBe(false);
  });

  it("permissão em profissional sem vínculo → false", () => {
    const ctx = resolveAccessContext(USER_A, [membershipA]);
    expect(hasPermission(ctx, "queue:operate", PROF_B)).toBe(false);
    expect(roleFor(ctx, PROF_B)).toBeNull();
  });

  it("sem profissional ativo → false", () => {
    const ctx = resolveAccessContext(USER_A, []);
    expect(hasPermission(ctx, "queue:operate")).toBe(false);
  });
});
