import { describe, expect, it } from "vitest";
import {
  authorizeOperation,
  authorizeOrganizationAccess,
  authorizePublicPayload,
  authorizeRouteAccess,
} from "./authorization";
import {
  ANONYMOUS_CONTEXT,
  resolveAccessContext,
  type ProfessionalMembership,
  type UserIdentity,
} from "./identity";

const USER_A: UserIdentity = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@exemplo.com",
};
const PROF_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROF_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORG_X = "00000000-0000-4000-8000-000000000001";
const ORG_Y = "00000000-0000-4000-8000-000000000002";

const membershipA: ProfessionalMembership = {
  professionalId: PROF_A,
  userId: USER_A.id,
  role: "owner",
  organizationId: ORG_X,
  createdAt: "2026-12-09T00:00:00Z",
};

const ctxMember = resolveAccessContext(USER_A, [membershipA]);
const ctxNoMembership = resolveAccessContext(USER_A, []);
const ctxAnonymous = ANONYMOUS_CONTEXT;

describe("testes negativos de segurança (ORDEM 09 §5)", () => {
  it("1. sem sessão → rota privada negada (UNAUTHENTICATED)", () => {
    const d = authorizeRouteAccess(ctxAnonymous, {
      requiresAuth: true,
      requiresMembership: true,
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "UNAUTHENTICATED" }));
  });

  it("2. sessão inválida (= sem usuário validado) → operação negada", () => {
    const d = authorizeOperation(ctxAnonymous, {
      professionalId: PROF_A,
      permission: "queue:operate",
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "UNAUTHENTICATED" }));
  });

  it("3. autenticado sem vínculo → painel negado (NO_MEMBERSHIP)", () => {
    const d = authorizeRouteAccess(ctxNoMembership, {
      requiresAuth: true,
      requiresMembership: true,
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "NO_MEMBERSHIP" }));
  });

  it("4. profissional A consulta B alterando o identificador → negado", () => {
    const d = authorizeOperation(ctxMember, {
      professionalId: PROF_B,
      permission: "professional:read",
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "FORBIDDEN" }));
  });

  it("5. profissional A executa operação em nome de B → negado", () => {
    const d = authorizeOperation(ctxMember, {
      professionalId: PROF_B,
      permission: "services:manage",
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "FORBIDDEN" }));
  });

  it("6. usuário acessa organização à qual não pertence → negado", () => {
    const d = authorizeOrganizationAccess(ctxMember, ORG_Y);
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "FORBIDDEN" }));
    expect(authorizeOrganizationAccess(ctxMember, ORG_X).allowed).toBe(true);
  });

  it("7. sessão expirada (= contexto anterior sem usuário válido) → negado", () => {
    // Uma sessão expirada não produz usuário validado: o servidor resolve
    // o contexto como anônimo. Reutilizar o contexto antigo não autoriza.
    const expiredAsAnonymous = resolveAccessContext(null, [membershipA]);
    expect(expiredAsAnonymous.status).toBe("anonymous");
    const d = authorizeOperation(expiredAsAnonymous, {
      professionalId: PROF_A,
      permission: "queue:operate",
    });
    expect(d).toEqual(expect.objectContaining({ allowed: false, code: "UNAUTHENTICATED" }));
  });

  it("8. dados públicos não expõem campos privados", () => {
    const safe = authorizePublicPayload({
      displayName: "Barbearia do João",
      services: [{ name: "Corte", priceCents: 2500 }],
    });
    expect(safe.allowed).toBe(true);

    const leaked = authorizePublicPayload({
      displayName: "Barbearia do João",
      phone: "(11) 99999-0000",
      ownerId: USER_A.id,
      services: [{ name: "Corte", email: "joao@exemplo.com" }],
    });
    expect(leaked).toEqual(expect.objectContaining({ allowed: false, code: "FORBIDDEN" }));
  });
});

describe("casos positivos", () => {
  it("membro owner executa operação no próprio profissional", () => {
    expect(
      authorizeOperation(ctxMember, {
        professionalId: PROF_A,
        permission: "services:manage",
      }),
    ).toEqual({ allowed: true });
  });

  it("vitrine pública acessível sem login", () => {
    expect(
      authorizeRouteAccess(ctxAnonymous, {
        requiresAuth: false,
        requiresMembership: false,
      }),
    ).toEqual({ allowed: true });
  });
});
