import { describe, expect, it } from "vitest";
import { loginErrorMessage, validateEmailOnly, validateLoginInput } from "./auth-validation";

describe("validateLoginInput", () => {
  it("aceita e-mail e senha válidos (com trim)", () => {
    const r = validateLoginInput({ email: "  ana@exemplo.com ", password: "segredo1" });
    expect(r).toEqual({ ok: true, data: { email: "ana@exemplo.com", password: "segredo1" } });
  });

  it("rejeita e-mail inválido e senha curta", () => {
    expect(validateLoginInput({ email: "ana", password: "segredo1" }).ok).toBe(false);
    expect(validateLoginInput({ email: "ana@exemplo.com", password: "123" }).ok).toBe(false);
    expect(validateLoginInput({ email: "", password: "" }).ok).toBe(false);
  });
});

describe("validateEmailOnly", () => {
  it("aceita e-mail válido, rejeita inválido", () => {
    expect(validateEmailOnly("ana@exemplo.com")).toEqual({
      ok: true,
      email: "ana@exemplo.com",
    });
    expect(validateEmailOnly("ana").ok).toBe(false);
  });
});

describe("loginErrorMessage", () => {
  it("traduz credenciais inválidas sem vazar detalhe interno", () => {
    expect(loginErrorMessage(new Error("Invalid login credentials"))).toBe(
      "E-mail ou senha incorretos.",
    );
    expect(loginErrorMessage(new Error("Email not confirmed"))).toContain("não confirmado");
    expect(loginErrorMessage(new Error("boom interno"))).toBe(
      "Não foi possível entrar. Tente novamente.",
    );
  });
});
