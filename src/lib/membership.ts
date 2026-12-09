import { ProfessionalMembershipSchema, type ProfessionalMembership } from "./identity";

/**
 * Provedores de vínculos profissional ↔ usuário — ORDEM 09.
 *
 * A resolução de vínculos é a peça que transforma "usuário autenticado" em
 * "profissional com contexto". O provedor Supabase lê a tabela
 * `professional_members` (migração de fundação Elite, ainda NÃO aplicada no
 * banco remoto — ver `docs/IDENTITY_MIGRATION.md`); enquanto a tabela não
 * existir, ele falha com `MembershipNotConfiguredError` explícito, nunca com
 * lista vazia silenciosa (lista vazia significaria "sem vínculo", o que
 * seria uma afirmação falsa sobre o banco).
 */

export class MembershipNotConfiguredError extends Error {
  constructor(message = "Tabela professional_members não instalada no banco.") {
    super(message);
    this.name = "MembershipNotConfiguredError";
  }
}

export interface MembershipProvider {
  listMemberships(userId: string): Promise<ProfessionalMembership[]>;
}

/** Provedor em memória — testes e desenvolvimento local. */
export class InMemoryMembershipProvider implements MembershipProvider {
  constructor(private readonly memberships: ProfessionalMembership[]) {}

  async listMemberships(userId: string): Promise<ProfessionalMembership[]> {
    return this.memberships.filter((m) => m.userId === userId);
  }
}

type MembershipRow = {
  professional_id: string;
  user_id: string;
  role: string;
  organization_id?: string | null;
  created_at: string;
};

type MembershipQueryResult = {
  data: MembershipRow[] | null;
  error: { code?: string; message: string } | null;
};

/** Erro do PostgREST quando a relação não existe (tabela não instalada). */
export function isMissingTableError(error: { code?: string; message: string }): boolean {
  return (
    error.code === "PGRST205" ||
    /could not find the table/i.test(error.message) ||
    /relation .* does not exist/i.test(error.message)
  );
}

/**
 * Provedor Supabase. Recebe a função de consulta injetada (o cliente com
 * escopo do usuário, vindo do middleware `requireSupabaseAuth`) para que o
 * acesso ao banco passe pelo RLS do usuário autenticado — nunca pelo
 * service-role para leitura de vínculos.
 */
export class SupabaseMembershipProvider implements MembershipProvider {
  constructor(private readonly query: (userId: string) => Promise<MembershipQueryResult>) {}

  async listMemberships(userId: string): Promise<ProfessionalMembership[]> {
    const { data, error } = await this.query(userId);
    if (error) {
      if (isMissingTableError(error)) throw new MembershipNotConfiguredError();
      throw new Error(`Falha ao consultar vínculos: ${error.message}`);
    }
    return (data ?? []).map((row) =>
      ProfessionalMembershipSchema.parse({
        professionalId: row.professional_id,
        userId: row.user_id,
        role: row.role,
        organizationId: row.organization_id ?? null,
        createdAt: row.created_at,
      }),
    );
  }
}
