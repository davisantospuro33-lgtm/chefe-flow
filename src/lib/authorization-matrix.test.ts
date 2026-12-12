// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  authorizeOperation,
  authorizeOrganizationAccess,
  authorizePublicPayload,
  authorizeRouteAccess,
} from "./authorization";
import { authorizePanelOperation } from "./panel-operations";
import { canAccessLab, ceoHasNoProfessionalContext, resolveCeoAccess } from "./ceo-access";
import {
  ANONYMOUS_CONTEXT,
  resolveAccessContext,
  type AccessContext,
  type ProfessionalMembership,
} from "./identity";

/**
 * Matriz executável de autorização — ORDEM 15 (§6).
 *
 * Prova a separação dos contextos na camada de decisão (sem I/O):
 * PLATFORM_OWNER ≠ PROFESSIONAL_OWNER ≠ manager ≠ staff ≠ cliente ≠
 * visitante ≠ simulação. Cada papel é validado separadamente; acumular
 * papéis não soma privilégio entre contextos.
 *
 * O criador pode acumular PLATFORM_OWNER e PROFESSIONAL_OWNER, mas cada
 * papel é resolvido por uma função diferente, com credenciais diferentes:
 * o Lab compara userId com a variável do servidor; o painel profissional
 * resolve memberships. Ser dono da plataforma não opera o negócio, e ser
 * dono de um negócio não governa a plataforma.
 */

const OWNER_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PROF_A = "11111111-1111-4111-8111-111111111111";
const PROF_B = "22222222-2222-4222-8222-222222222222";

function membership(
  userId: string,
  professionalId: string,
  role: "owner" | "manager" | "staff",
): ProfessionalMembership {
  return {
    professionalId,
    userId,
    role,
    organizationId: null,
    createdAt: "2026-12-11T00:00:00.000Z",
  };
}

function contextOf(userId: string | null, ms: ProfessionalMembership[]): AccessContext {
  return resolveAccessContext(
    userId ? { id: userId, email: `${userId}@exemplo.com` } : null,
    ms,
    ms[0]?.professionalId ?? null,
  );
}

describe("PLATFORM_OWNER (Laboratório /ceo)", () => {
  it("só o userId igual ao owner do servidor é platform_owner", () => {
    const owner = resolveCeoAccess(OWNER_USER_ID, OWNER_USER_ID);
    expect(owner.status).toBe("owner");
    expect(owner.platformRole).toBe("platform_owner");
    expect(canAccessLab(owner)).toBe(true);
  });

  it("usuário autenticado diferente do owner não entra no Lab", () => {
    const other = resolveCeoAccess(OTHER_USER_ID, OWNER_USER_ID);
    expect(other.status).toBe("not_owner");
    expect(canAccessLab(other)).toBe(false);
  });

  it("sem sessão e sem owner configurado não entram no Lab", () => {
    expect(canAccessLab(resolveCeoAccess(null, OWNER_USER_ID))).toBe(false);
    expect(resolveCeoAccess(OWNER_USER_ID, null).status).toBe("owner_not_configured");
    expect(canAccessLab(resolveCeoAccess(OWNER_USER_ID, null))).toBe(false);
    expect(canAccessLab(resolveCeoAccess(OWNER_USER_ID, undefined))).toBe(false);
  });

  it("platform_owner não carrega contexto profissional", () => {
    const owner = resolveCeoAccess(OWNER_USER_ID, OWNER_USER_ID);
    expect(ceoHasNoProfessionalContext(owner)).toBe(true);
  });
});

describe("PROFESSIONAL_OWNER / manager / staff (painel)", () => {
  it("owner do profissional A opera A com a permissão do papel", () => {
    const ctx = contextOf(OWNER_USER_ID, [membership(OWNER_USER_ID, PROF_A, "owner")]);
    expect(ctx.status).toBe("member");
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "schedule:manage" }),
    ).toEqual({
      allowed: true,
    });
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "members:manage" }),
    ).toEqual({
      allowed: true,
    });
  });

  it("profissional A NÃO opera o profissional B (isolamento por vínculo)", () => {
    const ctx = contextOf(OWNER_USER_ID, [membership(OWNER_USER_ID, PROF_A, "owner")]);
    const decision = authorizeOperation(ctx, {
      professionalId: PROF_B,
      permission: "schedule:manage",
    });
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) expect(decision.code).toBe("FORBIDDEN");
  });

  it("manager gerencia agenda e configurações, mas não gerencia membros", () => {
    const ctx = contextOf(OTHER_USER_ID, [membership(OTHER_USER_ID, PROF_A, "manager")]);
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "schedule:manage" }),
    ).toEqual({ allowed: true });
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "settings:manage" }),
    ).toEqual({ allowed: true });
    const noMembers = authorizeOperation(ctx, {
      professionalId: PROF_A,
      permission: "members:manage",
    });
    expect(noMembers.allowed).toBe(false);
    if (!noMembers.allowed) expect(noMembers.code).toBe("FORBIDDEN");
  });

  it("staff opera a fila, mas não gerencia serviços nem membros", () => {
    const ctx = contextOf(OTHER_USER_ID, [membership(OTHER_USER_ID, PROF_A, "staff")]);
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "queue:operate" }),
    ).toEqual({
      allowed: true,
    });
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "services:manage" }).allowed,
    ).toBe(false);
  });

  it("autenticado sem vínculo não opera nenhum negócio", () => {
    const ctx = contextOf(OTHER_USER_ID, []);
    expect(ctx.status).toBe("authenticated_no_membership");
    const decision = authorizeOperation(ctx, {
      professionalId: PROF_A,
      permission: "schedule:manage",
    });
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) expect(decision.code).toBe("NO_MEMBERSHIP");
    expect(
      authorizeRouteAccess(ctx, { requiresAuth: true, requiresMembership: true }).allowed,
    ).toBe(false);
  });

  it("vínculo de outro usuário é inconsistência, não acesso", () => {
    const ctx = resolveAccessContext(
      { id: OTHER_USER_ID, email: "outro@exemplo.com" },
      [membership(OWNER_USER_ID, PROF_A, "owner")],
      PROF_A,
    );
    expect(ctx.status).toBe("inconsistent");
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "schedule:manage" }).allowed,
    ).toBe(false);
  });

  it("organização: só vale com vínculo a profissional dela", () => {
    const org = "33333333-3333-4333-8333-333333333333";
    const withOrg: ProfessionalMembership = {
      ...membership(OWNER_USER_ID, PROF_A, "owner"),
      organizationId: org,
    };
    const ctx = contextOf(OWNER_USER_ID, [withOrg]);
    expect(authorizeOrganizationAccess(ctx, org)).toEqual({ allowed: true });
    expect(authorizeOrganizationAccess(ctx, "44444444-4444-4444-8444-444444444444").allowed).toBe(
      false,
    );
  });
});

describe("cliente e visitante", () => {
  it("visitante não acessa rota que exige auth nem operação privada", () => {
    expect(
      authorizeRouteAccess(ANONYMOUS_CONTEXT, { requiresAuth: true, requiresMembership: false })
        .allowed,
    ).toBe(false);
    expect(
      authorizeOperation(ANONYMOUS_CONTEXT, {
        professionalId: PROF_A,
        permission: "queue:operate",
      }).allowed,
    ).toBe(false);
  });

  it("payload público não vaza campo privado", () => {
    const decision = authorizePublicPayload({ name: "Davi", phone: "11999999999" });
    expect(decision.allowed).toBe(false);
    expect(authorizePublicPayload({ name: "Davi", service: "corte" })).toEqual({
      allowed: true,
    });
  });
});

describe("painel singleton hoje (dupla sessão, sem membership)", () => {
  it("a operação do painel exige as duas sessões — e NÃO é autorização por profissional", () => {
    // O painel atual não resolve membership (a migration não foi aplicada):
    // a barreira disponível é a dupla sessão. O teste prova a barreira e
    // documenta o limite: ela não distingue o profissional A do B.
    expect(authorizePanelOperation({ hasSupabaseSession: true, hasPinSession: true })).toEqual({
      allowed: true,
    });
    expect(
      authorizePanelOperation({ hasSupabaseSession: true, hasPinSession: false }).allowed,
    ).toBe(false);
    // A autorização por profissional real é outra função, com outro
    // contrato — e hoje ela nega sem vínculo (ver acima).
    const ctx = contextOf(OTHER_USER_ID, []);
    expect(
      authorizeOperation(ctx, { professionalId: PROF_A, permission: "schedule:manage" }).allowed,
    ).toBe(false);
  });
});

describe("simulação do Laboratório não produz operação real", () => {
  it("a máquina de simulação é estado local puro, sem escrita", () => {
    const sim = readFileSync(resolve(__dirname, "client-simulation.ts"), "utf-8");
    expect(sim).not.toContain("supabase");
    expect(sim).not.toContain("createServerFn");
    expect(sim).not.toContain("fetch(");
    const component = readFileSync(
      resolve(__dirname, "../components/flow/ClientSimulation.tsx"),
      "utf-8",
    );
    expect(component).not.toContain("supabase");
    expect(component).not.toContain("useChefeStore");
    expect(component).toContain("Simulação");
  });

  it("o Lab marca o modo simulação como sem reserva nem notificação real", () => {
    const ceo = readFileSync(resolve(__dirname, "../routes/ceo.tsx"), "utf-8");
    expect(ceo).toContain("nenhuma reserva real, nenhuma notificação externa");
  });
});
