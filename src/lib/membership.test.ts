import { describe, expect, it } from "vitest";
import {
  InMemoryMembershipProvider,
  MembershipNotConfiguredError,
  SupabaseMembershipProvider,
  isMissingTableError,
  type MembershipProvider,
} from "./membership";
import type { ProfessionalMembership } from "./identity";

const PROF_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_A = "11111111-1111-4111-8111-111111111111";

const membershipA: ProfessionalMembership = {
  professionalId: PROF_A,
  userId: USER_A,
  role: "owner",
  organizationId: null,
  createdAt: "2026-12-09T00:00:00Z",
};

describe("InMemoryMembershipProvider", () => {
  it("devolve só os vínculos do usuário pedido", async () => {
    const provider: MembershipProvider = new InMemoryMembershipProvider([
      membershipA,
      { ...membershipA, userId: "22222222-2222-4222-8222-222222222222" },
    ]);
    await expect(provider.listMemberships(USER_A)).resolves.toEqual([membershipA]);
    await expect(
      provider.listMemberships("22222222-2222-4222-8222-222222222222"),
    ).resolves.toHaveLength(1);
    await expect(provider.listMemberships("33333333-3333-4333-8333-333333333333")).resolves.toEqual(
      [],
    );
  });
});

describe("SupabaseMembershipProvider", () => {
  it("mapeia linhas da tabela para vínculos tipados", async () => {
    const provider = new SupabaseMembershipProvider(async () => ({
      data: [
        {
          professional_id: PROF_A,
          user_id: USER_A,
          role: "owner",
          organization_id: null,
          created_at: "2026-12-09T00:00:00Z",
        },
      ],
      error: null,
    }));
    await expect(provider.listMemberships(USER_A)).resolves.toEqual([membershipA]);
  });

  it("tabela ausente (PGRST205) → MembershipNotConfiguredError explícito", async () => {
    const provider = new SupabaseMembershipProvider(async () => ({
      data: null,
      error: { code: "PGRST205", message: "Could not find the table" },
    }));
    await expect(provider.listMemberships(USER_A)).rejects.toBeInstanceOf(
      MembershipNotConfiguredError,
    );
  });

  it("outro erro de banco → erro genérico, sem fingir lista vazia", async () => {
    const provider = new SupabaseMembershipProvider(async () => ({
      data: null,
      error: { code: "42501", message: "permission denied" },
    }));
    await expect(provider.listMemberships(USER_A)).rejects.toThrow(/Falha ao consultar vínculos/);
  });
});

describe("isMissingTableError", () => {
  it("detecta PGRST205 e mensagens de relação inexistente", () => {
    expect(isMissingTableError({ code: "PGRST205", message: "x" })).toBe(true);
    expect(
      isMissingTableError({
        message: 'relation "public.professional_members" does not exist',
      }),
    ).toBe(true);
    expect(isMissingTableError({ code: "42501", message: "denied" })).toBe(false);
  });
});
