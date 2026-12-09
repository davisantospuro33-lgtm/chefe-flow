import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Loader2, LogOut, ShieldAlert, ShieldCheck, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccessContext } from "@/lib/identity.functions";
import type { AccessContext } from "@/lib/identity";
import { PinLock } from "@/components/chefe/PinLock";
import { ProfessionalAccessContext } from "./ProfessionalAccess";
import { FlowButton } from "./FlowButton";

/**
 * Gate de acesso do painel profissional — ORDEM 09.
 *
 * Dois estados explicitamente separados:
 * - NOVO (Supabase Auth): sessão validada no servidor via
 *   `getMyAccessContext` (middleware `requireSupabaseAuth`). Membro →
 *   painel; sem vínculo / infra pendente → telas próprias, sem acesso.
 * - LEGADO (PIN): `PinLock` preservado como caminho de transição. É acesso
 *   provisório, marcado como tal — NÃO é autenticação profissional segura
 *   (V-01/V-02) e será removido quando a migração de identidade for aplicada
 *   e o primeiro profissional for vinculado.
 *
 * A sessão é recuperada por `onAuthStateChange` + `getSession` implícito no
 * `getMyAccessContext` (o attacher anexa o token vigente a cada chamada).
 */

type GateState =
  | { state: "loading" }
  | { state: "member"; context: AccessContext }
  | { state: "no-session" }
  | { state: "no-membership" }
  | { state: "not-configured" }
  | { state: "error"; message: string }
  | { state: "legacy-pin" };

function isUnauthorizedError(error: unknown): boolean {
  return error instanceof Error && /unauthorized/i.test(error.message);
}

export function ProfessionalAuthGate({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<GateState>({ state: "loading" });

  const resolve = useCallback(async () => {
    setGate({ state: "loading" });
    try {
      const result = await getMyAccessContext();
      if (result.ok) {
        setGate({ state: "member", context: result.context });
        return;
      }
      if (result.code === "NO_MEMBERSHIP") {
        setGate({ state: "no-membership" });
        return;
      }
      if (result.code === "NOT_CONFIGURED") {
        setGate({ state: "not-configured" });
        return;
      }
      setGate({ state: "error", message: result.message });
    } catch (error) {
      if (isUnauthorizedError(error)) {
        setGate({ state: "no-session" });
        return;
      }
      setGate({
        state: "error",
        message: error instanceof Error ? error.message : "Falha ao verificar acesso.",
      });
    }
  }, []);

  useEffect(() => {
    void resolve();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED") {
        void resolve();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [resolve]);

  if (gate.state === "loading") {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (gate.state === "member") {
    return (
      <ProfessionalAccessContext.Provider value={gate.context}>
        {children}
      </ProfessionalAccessContext.Provider>
    );
  }

  if (gate.state === "legacy-pin") {
    return (
      <>
        <LegacyBanner />
        <PinLock>{children}</PinLock>
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-background px-6 py-12 text-foreground">
      <ShieldCheck className="h-8 w-8" />
      <h1 className="mt-4 text-2xl font-black uppercase tracking-widest">Acesso profissional</h1>

      {gate.state === "no-session" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Entre com sua conta profissional para acessar o painel. A sessão é validada no servidor
            — o painel não aceita mais identidade escolhida no navegador.
          </p>
          <div className="mt-8 space-y-3">
            <FlowButton asChild className="w-full">
              <a href="/login">Entrar com conta profissional</a>
            </FlowButton>
            <FlowButton
              variant="outline"
              className="w-full"
              onClick={() => setGate({ state: "legacy-pin" })}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Acesso legado (PIN)
            </FlowButton>
            <p className="text-center text-xs text-muted-foreground">
              O acesso por PIN é provisório e será removido quando a autenticação profissional
              estiver completa.
            </p>
          </div>
        </>
      )}

      {gate.state === "no-membership" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Você entrou, mas sua conta ainda não tem vínculo com nenhum profissional. Peça ao
            responsável pelo estabelecimento para vincular sua conta.
          </p>
          <div className="mt-8 space-y-3">
            <FlowButton
              variant="outline"
              className="w-full"
              onClick={() => setGate({ state: "legacy-pin" })}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Acesso legado (PIN)
            </FlowButton>
            <FlowButton
              variant="ghost"
              className="w-full"
              onClick={() => void supabase.auth.signOut()}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </FlowButton>
          </div>
        </>
      )}

      {gate.state === "not-configured" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            A infraestrutura de vínculos profissionais ainda não foi instalada no banco (migração
            preparada, não aplicada). Enquanto isso, o painel segue pelo acesso legado.
          </p>
          <div className="mt-8">
            <FlowButton
              variant="outline"
              className="w-full"
              onClick={() => setGate({ state: "legacy-pin" })}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Acesso legado (PIN)
            </FlowButton>
          </div>
        </>
      )}

      {gate.state === "error" && (
        <>
          <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {gate.message}
          </p>
          <div className="mt-8 space-y-3">
            <FlowButton className="w-full" onClick={() => void resolve()}>
              Tentar novamente
            </FlowButton>
            <FlowButton
              variant="outline"
              className="w-full"
              onClick={() => setGate({ state: "legacy-pin" })}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Acesso legado (PIN)
            </FlowButton>
          </div>
        </>
      )}
    </main>
  );
}

function LegacyBanner() {
  return (
    <div className="bg-muted px-4 py-2 text-center text-xs font-semibold text-muted-foreground">
      Acesso legado (PIN) — provisório. A autenticação profissional segura é por conta Supabase; o
      PIN será removido após a migração de identidade.
    </div>
  );
}
