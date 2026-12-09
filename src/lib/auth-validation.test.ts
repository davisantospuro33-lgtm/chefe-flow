import { describe, expect, it } from "vitest";
import {
  loginErrorMessage,
  validateEmailOnly,
  validateLoginInput,
  validateNewPasswordInput,
} from "./auth-validation";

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

describe("validateNewPasswordInput", () => {
  it("aceita senhas iguais com 6+ caracteres", () => {
    const r = validateNewPasswordInput({ password: "nova12", confirmPassword: "nova12" });
    expect(r.ok).toBe(true);
  });

  it("rejeita senhas diferentes e senha curta", () => {
    expect(
      validateNewPasswordInput({ password: "nova12", confirmPassword: "outra12" }),
    ).toMatchObject({ ok: false });
    expect(validateNewPasswordInput({ password: "123", confirmPassword: "123" })).toMatchObject({
      ok: false,
    });
    const mismatch = validateNewPasswordInput({
      password: "nova12",
      confirmPassword: "outra12",
    });
    if (!mismatch.ok) expect(mismatch.errors.confirmPassword).toContain("não coincidem");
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
