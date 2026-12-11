import { describe, expect, it } from "vitest";
import { authorizeDemoReset } from "./demo-reset-auth";

const LEGITIMATE = {
  hasSupabaseSession: true,
  hasPinSession: true,
  confirmed: true,
  isProd: false,
};

describe("authorizeDemoReset (ORDEM 12 §4)", () => {
  it("chamada legítima (dupla sessão + confirmação + não-produção) → permitida", () => {
    expect(authorizeDemoReset(LEGITIMATE).allowed).toBe(true);
  });

  it("chamada anônima (sem sessão) → bloqueada", () => {
    expect(authorizeDemoReset({ ...LEGITIMATE, hasSupabaseSession: false }).allowed).toBe(false);
  });

  it("autenticado sem privilégio profissional (sem sessão PIN) → bloqueado", () => {
    // Um cliente autenticado NÃO pode resetar: a sessão PIN é a credencial
    // do profissional.
    expect(authorizeDemoReset({ ...LEGITIMATE, hasPinSession: false }).allowed).toBe(false);
  });

  it("ambiente de produção simulado → bloqueado mesmo com tudo válido", () => {
    expect(authorizeDemoReset({ ...LEGITIMATE, isProd: true }).allowed).toBe(false);
  });

  it("sem confirmação → bloqueado", () => {
    expect(authorizeDemoReset({ ...LEGITIMATE, confirmed: false }).allowed).toBe(false);
  });

  it("confirmação não substitui autorização: { confirmed: true } sozinho não basta", () => {
    expect(
      authorizeDemoReset({
        hasSupabaseSession: false,
        hasPinSession: false,
        confirmed: true,
        isProd: false,
      }).allowed,
    ).toBe(false);
  });
});
