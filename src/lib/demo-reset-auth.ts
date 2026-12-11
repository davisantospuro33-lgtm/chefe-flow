/**
 * Autorização do resetDemo — ORDEM 12 (§4).
 *
 * A confirmação do usuário NÃO é autorização. O reset só é permitido quando
 * TODAS as condições valem:
 * 1. Sessão Supabase validada no servidor (identidade real).
 * 2. Sessão profissional (PIN, validada no servidor) — o reset é uma ação
 *    do profissional, não de um cliente autenticado.
 * 3. Confirmação explícita (`{ confirmed: true }`).
 * 4. Ambiente não-produção (o servidor decide; o cliente não).
 *
 * Limitação conhecida: o PIN é uma credencial fraca (V-01/V-02). A
 * autorização por vínculo profissional (membership) só existirá após a
 * migração de identidade; até lá, a dupla sessão é a melhor barreira
 * disponível — e o RLS aberto (V-03) continua permitindo escrita direta
 * via PostgREST com a chave anônima (ver docs/LEGACY_RLS_MAP.md). Este
 * módulo fecha o caminho da APLICAÇÃO, não o da camada de dados.
 */
export interface DemoResetAuthorization {
  /** Sessão Supabase validada (middleware requireSupabaseAuth). */
  hasSupabaseSession: boolean;
  /** Sessão profissional PIN validada (requireChefeSession, servidor). */
  hasPinSession: boolean;
  confirmed: boolean;
  /** Decidido no servidor (process.env.NODE_ENV), nunca no cliente. */
  isProd: boolean;
}

export function authorizeDemoReset(input: DemoResetAuthorization): {
  allowed: boolean;
  reason?: string;
} {
  if (input.isProd) {
    return { allowed: false, reason: "resetDemo desabilitado em produção." };
  }
  if (!input.hasSupabaseSession) {
    return { allowed: false, reason: "resetDemo exige sessão autenticada." };
  }
  if (!input.hasPinSession) {
    return {
      allowed: false,
      reason: "resetDemo exige sessão profissional válida.",
    };
  }
  if (!input.confirmed) {
    return { allowed: false, reason: "resetDemo exige confirmação explícita." };
  }
  return { allowed: true };
}
