import { z } from "zod";

/**
 * Validação do formulário de login profissional — ORDEM 09.
 * Pura (sem I/O): testável sem Supabase.
 */

export const LoginInputSchema = z.object({
  email: z.string().trim().min(1, "Informe o e-mail.").email("Informe um e-mail válido.").max(255),
  password: z
    .string()
    .min(1, "Informe a senha.")
    .min(6, "A senha tem ao menos 6 caracteres.")
    .max(128),
});

export type LoginInput = z.infer<typeof LoginInputSchema>;

export type LoginValidation =
  | { ok: true; data: LoginInput }
  | { ok: false; errors: Record<string, string> };

export function validateLoginInput(input: { email: string; password: string }): LoginValidation {
  const parsed = LoginInputSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}

/** Valida só o e-mail (fluxo "esqueci a senha"). */
export function validateEmailOnly(
  email: string,
): { ok: true; email: string } | { ok: false; error: string } {
  const parsed = z
    .string()
    .trim()
    .min(1, "Informe o e-mail.")
    .email("Informe um e-mail válido.")
    .max(255)
    .safeParse(email);
  if (parsed.success) return { ok: true, email: parsed.data };
  return { ok: false, error: parsed.error.issues[0]?.message ?? "E-mail inválido." };
}

/** Traduz erros do Supabase Auth sem revelar detalhes internos. */
export function loginErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  if (/Invalid login credentials/i.test(raw)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(raw)) {
    return "E-mail ainda não confirmado. Verifique sua caixa de entrada.";
  }
  if (/too many requests/i.test(raw)) {
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  }
  return "Não foi possível entrar. Tente novamente.";
}

/** Nova senha (fluxo de recuperação): senha + confirmação idênticas. */
export const NewPasswordInputSchema = z
  .object({
    password: z
      .string()
      .min(1, "Informe a nova senha.")
      .min(6, "A senha tem ao menos 6 caracteres.")
      .max(128),
    confirmPassword: z.string().min(1, "Confirme a nova senha."),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export type NewPasswordInput = z.infer<typeof NewPasswordInputSchema>;

export type NewPasswordValidation =
  | { ok: true; data: NewPasswordInput }
  | { ok: false; errors: Record<string, string> };

export function validateNewPasswordInput(input: {
  password: string;
  confirmPassword: string;
}): NewPasswordValidation {
  const parsed = NewPasswordInputSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
