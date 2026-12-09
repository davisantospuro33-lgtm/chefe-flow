import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AccessContext } from "./identity";

/**
 * Server functions de identidade — ORDEM 09.
 *
 * Identidade confiável: o middleware `requireSupabaseAuth` valida o JWT no
 * servidor (getClaims) e injeta `userId` + cliente Supabase com escopo do
 * usuário no contexto. Nenhum identificador vindo do navegador é aceito
 * como prova de identidade: o `professionalId` de `switchProfessional` é
 * validado contra os vínculos resolvidos no servidor.
 *
 * Retorno discriminado `{ ok, ... }` em vez de throw para os estados
 * esperados (sem vínculo / infra pendente), para o cliente distinguir sem
 * analisar texto de erro. Sessão ausente/inválida/expirada continua sendo
 * throw do middleware ("Unauthorized: ...") — o gate mapeia para no-session.
 */

export type AccessContextResult =
  | { ok: true; context: AccessContext }
  | { ok: false; code: "NO_MEMBERSHIP" | "NOT_CONFIGURED" | "FORBIDDEN"; message: string };

// O cliente com escopo do usuário, com o mínimo necessário para a consulta
// de vínculos. A tabela `professional_members` ainda não existe nos tipos
// gerados (migração preparada, não aplicada) — por isso o acesso é feito por
// esta interface estrutural, contida neste arquivo.
type MembershipQueryClient = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string,
      ) => Promise<{
        data: Array<{
          professional_id: string;
          user_id: string;
          role: string;
          organization_id: string | null;
          created_at: string;
        }> | null;
        error: { code?: string; message: string } | null;
      }>;
    };
  };
};

async function loadAccess(
  userId: string,
  email: string | null,
  supabase: MembershipQueryClient,
  requestedProfessionalId?: string | null,
): Promise<AccessContextResult> {
  const { resolveAccessContextForUser, AuthContextError } = await import("./auth.server");
  const { SupabaseMembershipProvider } = await import("./membership");

  const provider = new SupabaseMembershipProvider(async (uid) => {
    const { data, error } = await supabase
      .from("professional_members")
      .select("professional_id,user_id,role,organization_id,created_at")
      .eq("user_id", uid);
    return { data, error };
  });

  try {
    const context = await resolveAccessContextForUser(
      { id: userId, email },
      provider,
      requestedProfessionalId,
    );
    if (context.status === "authenticated_no_membership") {
      return {
        ok: false,
        code: "NO_MEMBERSHIP",
        message: "Sua conta não tem vínculo com nenhum profissional.",
      };
    }
    if (context.status === "inconsistent") {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "Contexto de acesso inconsistente. Faça login novamente.",
      };
    }
    return { ok: true, context };
  } catch (error) {
    if (error instanceof AuthContextError && error.code === "NOT_CONFIGURED") {
      return { ok: false, code: "NOT_CONFIGURED", message: error.message };
    }
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Não foi possível resolver seus vínculos profissionais.",
    };
  }
}

export const getMyAccessContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = typeof context.claims?.email === "string" ? context.claims.email : null;
    return loadAccess(context.userId, email, context.supabase as unknown as MembershipQueryClient);
  });

export const switchProfessional = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ professionalId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const email = typeof context.claims?.email === "string" ? context.claims.email : null;
    return loadAccess(
      context.userId,
      email,
      context.supabase as unknown as MembershipQueryClient,
      data.professionalId,
    );
  });
