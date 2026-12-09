import { useState, type FormEvent } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loginErrorMessage, validateEmailOnly, validateLoginInput } from "@/lib/auth-validation";
import { ClientLayout } from "@/components/flow/ClientLayout";
import { FlowButton } from "@/components/flow/FlowButton";
import { FlowField } from "@/components/flow/FlowField";

export const Route = createFileRoute("/login")({
  component: ProfessionalLogin,
});

/**
 * Login profissional — ORDEM 09.
 *
 * Somente entrada (sign-in). Não há cadastro público: contas profissionais
 * são criadas pelo responsável e vinculadas a um profissional no servidor.
 * A sessão criada aqui é validada no servidor pelo middleware
 * `requireSupabaseAuth` a cada chamada; o gate do painel resolve o contexto
 * de acesso a partir dela.
 *
 * Recuperação de senha: envia o e-mail de redefinição do Supabase. A tela
 * de definição da nova senha (link de recuperação) ainda NÃO está
 * implementada — ver `docs/AUTH_IDENTITY.md`.
 */
function ProfessionalLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const validated = validateLoginInput({ email, password });
    if (!validated.ok) {
      setError(validated.errors.email ?? validated.errors.password ?? "Verifique os campos.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(validated.data);
      if (error) throw error;
      await router.navigate({ to: "/painel" });
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function forgotPassword() {
    const checked = validateEmailOnly(email);
    if (!checked.ok) {
      setError("Informe um e-mail válido para receber a redefinição.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(checked.email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error) throw error;
      setForgotSent(true);
      setInfo("E-mail de redefinição enviado. Verifique sua caixa de entrada.");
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
        <h1 className="mt-4 text-2xl font-black uppercase tracking-widest">
          Entrar — Profissional
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Acesso ao painel do CHEFE FLOW. Sua sessão é validada no servidor e seu contexto
          profissional é resolvido a partir dos seus vínculos.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-3">
          <FlowField
            id="login-email"
            label="E-mail"
            type="email"
            autoComplete="email"
            required
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
          <FlowField
            id="login-password"
            label="Senha"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sua senha"
          />

          {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}
          {info && <p className="text-xs font-semibold text-emerald-500">{info}</p>}

          <FlowButton type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Entrar no painel
          </FlowButton>
        </form>

        <button
          type="button"
          onClick={() => void forgotPassword()}
          disabled={loading || forgotSent}
          className="mt-6 w-full text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-foreground disabled:opacity-60"
        >
          Esqueci a senha
        </button>
      </main>
    </ClientLayout>
  );
}
