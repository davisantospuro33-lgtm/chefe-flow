import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { getCeoAccess } from "@/lib/ceo.functions";
import { recordCeoAccessDecision } from "@/lib/admin-audit";
import { supabase } from "@/integrations/supabase/client";
import { LabProvider } from "./LabContext";
import { FlowButton } from "./FlowButton";
import { CeoIdentityContext } from "@/lib/ceo-identity";

/**
 * Gate do Laboratório CEO CHEFE — ORDEM 11 (§3, §4, §5).
 *
 * O acesso é decidido no servidor (`getCeoAccess`): sessão validada via
 * `requireSupabaseAuth` + user id comparado com `CEO_CHEFE_OWNER_USER_ID`.
 * Sem owner configurado → OWNER_NOT_CONFIGURED (bloqueado, com instruções).
 * Sem sessão → tela de login. Outro usuário → acesso negado.
 *
 * O gate NÃO concede nada por si só: cada rota alcançada pelo Laboratório
 * continua protegida pelo seu próprio gate (o painel, pelo
 * ProfessionalAuthGate; as rotas públicas, por serem públicas).
 */
type GateState =
  | { state: "loading" }
  | { state: "owner"; userId: string }
  | { state: "no-session" }
  | { state: "not-owner" }
  | { state: "not-configured" }
  | { state: "error"; message: string };

function isUnauthorizedError(error: unknown): boolean {
  return error instanceof Error && /unauthorized/i.test(error.message);
}

export function CeoGate({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<GateState>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function resolve() {
      setGate({ state: "loading" });
      try {
        const result = await getCeoAccess();
        if (cancelled) return;
        if (result.ok) {
          recordCeoAccessDecision("owner");
          setGate({ state: "owner", userId: result.access.userId ?? "" });
          return;
        }
        if (result.code === "OWNER_NOT_CONFIGURED") {
          recordCeoAccessDecision("owner_not_configured");
          setGate({ state: "not-configured" });
          return;
        }
        recordCeoAccessDecision("not_owner");
        setGate({ state: "not-owner" });
      } catch (error) {
        if (cancelled) return;
        if (isUnauthorizedError(error)) {
          recordCeoAccessDecision("no_session");
          setGate({ state: "no-session" });
          return;
        }
        setGate({
          state: "error",
          message: error instanceof Error ? error.message : "Erro desconhecido.",
        });
      }
    }

    void resolve();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED") {
        void resolve();
      }
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (gate.state === "owner") {
    return (
      <CeoIdentityContext.Provider value={{ userId: gate.userId }}>
        <LabProvider>{children}</LabProvider>
      </CeoIdentityContext.Provider>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-black uppercase tracking-widest">Laboratório CEO CHEFE</h1>

      {gate.state === "loading" && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Verificando o acesso administrativo…
        </p>
      )}

      {gate.state === "no-session" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            O Laboratório é o ambiente privado do criador da plataforma. Entre com a conta do
            proprietário para continuar.
          </p>
          <FlowButton asChild className="mt-8 w-full">
            <a href="/login">Entrar com conta do proprietário</a>
          </FlowButton>
        </>
      )}

      {gate.state === "not-owner" && (
        <p className="mt-2 text-sm text-muted-foreground">
          Esta conta não tem acesso administrativo à plataforma. O acesso ao Laboratório é exclusivo
          do proprietário, reconhecido no servidor.
        </p>
      )}

      {gate.state === "not-configured" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            O proprietário da plataforma ainda não foi configurado no servidor. O acesso
            administrativo está bloqueado até que o responsável configure o user id do proprietário
            na variável de ambiente do servidor (ver docs/CEO_CHEFE_LAB.md).
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nenhuma conta foi escolhida por suposição — nem mesmo a primeira cadastrada.
          </p>
        </>
      )}

      {gate.state === "error" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">{gate.message}</p>
          <FlowButton className="mt-8 w-full" onClick={() => window.location.reload()}>
            Tentar novamente
          </FlowButton>
        </>
      )}
    </main>
  );
}
