import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loginErrorMessage, validateNewPasswordInput } from "@/lib/auth-validation";
import { ClientLayout } from "@/components/flow/ClientLayout";
import { FlowButton } from "@/components/flow/FlowButton";
import { FlowField } from "@/components/flow/FlowField";

export const Route = createFileRoute("/redefinir-senha")({
  component: ResetPassword,
});

/**
 * Conclusão da recuperação de senha — ORDEM 10.
 *
 * O link de recuperação do Supabase chega com `#access_token=...&type=recovery`.
 * O cliente Supabase processa o hash e dispara o evento `PASSWORD_RECOVERY`
 * com uma sessão de recuperação. Esta página:
 * 1. aguarda a sessão de recuperação (evento ou `getSession`);
 * 2. sem sessão após o prazo → link inválido/expirado;
 * 3. com sessão → formulário de nova senha → `updateUser({ password })`;
 * 4. após atualizar → `signOut` (a sessão de recuperação não permanece) e
 *    redireciona para `/login`.
 *
 * Nenhuma senha é guardada em localStorage, Zustand ou logs — só no estado
 * transitório do formulário, limpo ao desmontar.
 */
const RECOVERY_WAIT_MS = 1500;

type PageState =
  | { state: "loading" }
  | { state: "recovery" }
  | { state: "invalid" }
  | { state: "done" };

export function ResetPassword() {
  const [page, setPage] = useState<PageState>({ state: "loading" });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let settled = false;
    const settle = (hasSession: boolean) => {
      if (settled) return;
      settled = true;
      setPage(hasSession ? { state: "recovery" } : { state: "invalid" });
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) settle(true);
      if (event === "SIGNED_OUT") settle(false);
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) settle(true);
      })
      .catch(() => settle(false));

    const timer = window.setTimeout(() => settle(false), RECOVERY_WAIT_MS);
    return () => {
      sub.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validated = validateNewPasswordInput({ password, confirmPassword });
    if (!validated.ok) {
      setError(
        validated.errors.password ?? validated.errors.confirmPassword ?? "Verifique os campos.",
      );
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: validated.data.password,
      });
      if (error) throw error;
      // A sessão de recuperação cumpriu seu papel: sair e pedir login novo.
      await supabase.auth.signOut();
      setPage({ state: "done" });
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ClientLayout>
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-12">
        <ShieldCheck className="h-8 w-8" />
        <h1 className="mt-4 text-2xl font-black uppercase tracking-widest">Redefinir senha</h1>

        {page.state === "loading" && (
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verificando o link de recuperação…
          </p>
        )}

        {page.state === "invalid" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Este link de recuperação é inválido, expirou ou já foi usado. Peça um novo link na
              tela de login.
            </p>
            <FlowButton asChild className="mt-8 w-full">
              <a href="/login">Voltar ao login</a>
            </FlowButton>
          </>
        )}

        {page.state === "done" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Senha alterada com sucesso. Entre com a nova senha.
            </p>
            <FlowButton asChild className="mt-8 w-full">
              <a href="/login">Entrar com a nova senha</a>
            </FlowButton>
          </>
        )}

        {page.state === "recovery" && (
          <form onSubmit={submit} className="mt-8 space-y-3">
            <p className="text-sm text-muted-foreground">
              Defina a nova senha da sua conta profissional.
            </p>
            <FlowField
              id="reset-password"
              label="Nova senha"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ao menos 6 caracteres"
            />
            <FlowField
              id="reset-password-confirm"
              label="Confirmar nova senha"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a nova senha"
            />
            {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}
            <FlowButton type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar nova senha
            </FlowButton>
          </form>
        )}
      </main>
    </ClientLayout>
  );
}
