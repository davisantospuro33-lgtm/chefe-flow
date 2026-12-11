/**
 * Suíte adversarial consolidada — ORDEM 13 (§11).
 *
 * Checklist vivo sobre a camada de decisão pura (sem I/O): cada caso aqui
 * é a versão mínima do risco; os cenários com I/O ficam nos arquivos
 * especializados, referenciados abaixo:
 *
 * - Falhas intermediárias do reset + concorrência: demo-reset-sequential.test.ts
 *   e demo-reset-rpc.test.ts (PGlite, com trigger que quebra o DELETE).
 * - Reset transacional + grants: demo-reset-rpc.test.ts.
 * - Funções legadas bloqueadas: legacy-pin-functions.test.ts.
 * - Escritas diretas (delete/check-in): operational-writes.test.ts.
 * - Fechamento de RLS + Storage: rls-closure-candidate.test.ts (PGlite).
 * - Atendente pública: atendente-input.test.ts.
 * - Separação das 3 experiências: ceo-access.test.ts, professional-access.test.ts.
 *
 * Nada aqui dispara notificação real nem operação real.
 */
import { describe, expect, it } from "vitest";
import { authorizeDemoReset } from "./demo-reset-auth";
import {
  authorizeOperation,
  authorizeOrganizationAccess,
  authorizePublicPayload,
  authorizeRouteAccess,
} from "./authorization";
import { canAccessLab, resolveCeoAccess } from "./ceo-access";
import type { AccessContext } from "./identity";
import { RateLimiter } from "./rate-limit";
import { DeleteByIdSchema } from "./operational-delete";
import { AgendaEntrySchema, FitInSchema, QueueEntrySchema } from "./client-checkin";
import { AtendenteInputSchema } from "./atendente-input";

const OWNER_USER = "11111111-1111-4111-8111-111111111111";
const PROF_USER = "22222222-2222-4222-8222-222222222222";
const PROF_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROF_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORG_X = "00000000-0000-4000-8000-000000000001";
const ORG_Y = "00000000-0000-4000-8000-000000000002";

const anonymousContext: AccessContext = {
  status: "anonymous",
  user: null,
  memberships: [],
  activeProfessionalId: null,
  activeRole: null,
};

const noMembershipContext: AccessContext = {
  status: "authenticated_no_membership",
  user: { id: PROF_USER, email: "prof@example.com" },
  memberships: [],
  activeProfessionalId: null,
  activeRole: null,
};

const memberContext: AccessContext = {
  status: "member",
  user: { id: PROF_USER, email: "prof@example.com" },
  memberships: [
    {
      professionalId: PROF_A,
      organizationId: ORG_X,
      role: "staff",
      userId: PROF_USER,
      createdAt: "2026-12-11T00:00:00.000Z",
    },
  ],
  activeProfessionalId: PROF_A,
  activeRole: "staff",
};

describe("suíte adversarial — ORDEM 13 §11", () => {
  it("anônimo: reset negado, operação negada, rota negada, lab negado", () => {
    expect(
      authorizeDemoReset({
        hasSupabaseSession: false,
        hasPinSession: false,
        confirmed: true,
        isProd: false,
      }).allowed,
    ).toBe(false);
    expect(
      authorizeOperation(anonymousContext, {
        professionalId: PROF_A,
        permission: "queue:operate",
      }).allowed,
    ).toBe(false);
    expect(
      authorizeRouteAccess(anonymousContext, {
        requiresAuth: true,
        requiresMembership: true,
      }).allowed,
    ).toBe(false);
    expect(canAccessLab(resolveCeoAccess(null, OWNER_USER))).toBe(false);
  });

  it("autenticado sem vínculo: operação e rota com membership negadas", () => {
    expect(
      authorizeOperation(noMembershipContext, {
        professionalId: PROF_A,
        permission: "queue:operate",
      }),
    ).toMatchObject({ allowed: false, code: "NO_MEMBERSHIP" });
    expect(
      authorizeRouteAccess(noMembershipContext, {
        requiresAuth: true,
        requiresMembership: true,
      }),
    ).toMatchObject({ allowed: false, code: "NO_MEMBERSHIP" });
  });

  it("profissional tentando ação de proprietário: lab negado; staff não gerencia membros", () => {
    const access = resolveCeoAccess(PROF_USER, OWNER_USER);
    expect(access.status).toBe("not_owner");
    expect(canAccessLab(access)).toBe(false);
    // staff opera a fila do próprio profissional, mas não gerencia membros.
    expect(
      authorizeOperation(memberContext, {
        professionalId: PROF_A,
        permission: "queue:operate",
      }).allowed,
    ).toBe(true);
    expect(
      authorizeOperation(memberContext, {
        professionalId: PROF_A,
        permission: "members:manage",
      }),
    ).toMatchObject({ allowed: false, code: "FORBIDDEN" });
  });

  it("profissional tentando operar o profissional B: negado (fora do escopo)", () => {
    expect(
      authorizeOperation(memberContext, {
        professionalId: PROF_B,
        permission: "queue:operate",
      }),
    ).toMatchObject({ allowed: false, code: "FORBIDDEN" });
    expect(authorizeOrganizationAccess(memberContext, ORG_Y)).toMatchObject({
      allowed: false,
      code: "FORBIDDEN",
    });
    expect(authorizeOrganizationAccess(memberContext, ORG_X).allowed).toBe(true);
  });

  it("sessão PIN ausente/inválida/expirada: reset negado em cada caso", () => {
    const base = {
      hasSupabaseSession: true,
      confirmed: true,
      isProd: false,
    };
    // Ausente.
    expect(authorizeDemoReset({ ...base, hasPinSession: false }).allowed).toBe(false);
    // Sem sessão Supabase (sessão expirada/inválida no servidor).
    expect(
      authorizeDemoReset({ ...base, hasSupabaseSession: false, hasPinSession: true }).allowed,
    ).toBe(false);
    // Sem confirmação explícita.
    expect(authorizeDemoReset({ ...base, hasPinSession: true, confirmed: false }).allowed).toBe(
      false,
    );
    // Em produção, mesmo com tudo certo.
    expect(authorizeDemoReset({ ...base, hasPinSession: true, isProd: true }).allowed).toBe(false);
    // Tudo certo, fora de produção: permitido.
    expect(authorizeDemoReset({ ...base, hasPinSession: true }).allowed).toBe(true);
  });

  it("tentativas diretas de escrita: schemas rejeitam entrada inválida", () => {
    expect(DeleteByIdSchema.safeParse({ id: "nao-um-uuid" }).success).toBe(false);
    expect(DeleteByIdSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111" }).success).toBe(
      true,
    );
    expect(QueueEntrySchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
    expect(FitInSchema.safeParse({ name: "Ana", referencia: "x".repeat(121) }).success).toBe(false);
    expect(
      AgendaEntrySchema.safeParse({
        name: "Ana",
        scheduledAt: "2026-12-12",
      }).success,
    ).toBe(false); // exige datetime com offset
    expect(
      AgendaEntrySchema.safeParse({
        name: "Ana",
        scheduledAt: "2026-12-12T14:00:00-03:00",
      }).success,
    ).toBe(true);
  });

  it("operações públicas: entrada válida aceita; entrada abusiva rejeitada", () => {
    const valid = {
      messages: [{ role: "user" as const, content: "Oi, qual o preço?" }],
    };
    expect(AtendenteInputSchema.safeParse(valid).success).toBe(true);
    // 21 mensagens: acima do limite.
    expect(
      AtendenteInputSchema.safeParse({
        messages: Array.from({ length: 21 }, () => ({
          role: "user" as const,
          content: "oi",
        })),
      }).success,
    ).toBe(false);
    // Mensagem gigante.
    expect(
      AtendenteInputSchema.safeParse({
        messages: [{ role: "user" as const, content: "x".repeat(2001) }],
      }).success,
    ).toBe(false);
    // Papel fora do permitido.
    expect(
      AtendenteInputSchema.safeParse({
        messages: [{ role: "tool" as const, content: "oi" }],
      }).success,
    ).toBe(false);
  });

  it("payload público com dado privado é negado; payload público limpo passa", () => {
    expect(authorizePublicPayload({ username: "chefe", phone: "11999999999" }).allowed).toBe(false);
    expect(authorizePublicPayload({ username: "chefe", service_price: "R$ 25,00" }).allowed).toBe(
      true,
    );
  });

  it("rate limit: 10 requisições simultâneas do mesmo IP — 10 passam, a 11ª é bloqueada", () => {
    const limiter = new RateLimiter({ limit: 10, windowMs: 60_000 });
    const results = Array.from({ length: 11 }, () => limiter.check("atendente:1.2.3.4", 1000));
    expect(results.filter((r) => r.allowed)).toHaveLength(10);
    expect(results[10]).toMatchObject({ allowed: false });
    expect(results[10]!.retryAfterMs).toBeGreaterThan(0);
    // Outro IP não é afetado.
    expect(limiter.check("atendente:5.6.7.8", 1000).allowed).toBe(true);
  });

  it("dono da plataforma: lab permitido; owner não configurado bloqueia por desenho", () => {
    expect(canAccessLab(resolveCeoAccess(OWNER_USER, OWNER_USER))).toBe(true);
    expect(resolveCeoAccess(OWNER_USER, null).status).toBe("owner_not_configured");
    expect(canAccessLab(resolveCeoAccess(OWNER_USER, null))).toBe(false);
  });
});
