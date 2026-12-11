import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DeleteByIdSchema } from "./operational-delete";

/**
 * Exclusões operacionais — BLOQUEADAS (ORDEM 14 §3).
 *
 * Auditoria da ORDEM 14 (o que a ORDEM 13 não provou):
 *
 * 1. JWT: o middleware `requireSupabaseAuth` valida o Bearer com
 *    `supabase.auth.getClaims(token)` no servidor e exige `claims.sub`.
 *    Isso prova QUE o chamador é um usuário Auth — não QUAL profissional
 *    ele é, nem a que profissional o registro pertence.
 * 2. PIN: a sessão do painel valida o cookie (HMAC só-expiração,
 *    30 dias, sem usuário/profissional/revogação). O PIN é um segredo
 *    COMPARTILHADO por todo o painel: qualquer pessoa que o conheça tem
 *    a mesma "sessão profissional".
 * 3. Identidade do ator: o handler NEM RECEBIA o `context.userId` do
 *    middleware — apagava só com o id, sem registrar quem apagou.
 * 4. Profissional ativo: não existe na operação. Não há `professional_id`
 *    nas tabelas `chefe_*` (remoto: zero colunas com esse nome), nem
 *    tabela de memberships no remoto.
 * 5. Autorização sobre o profissional: IMPROVÁVEL com a estrutura atual.
 *    Não há vínculo para validar no servidor.
 * 6. Propriedade do registro: NÃO verificada — o delete usava só o
 *    id, sem nenhuma condição de dono.
 * 7. O id recebido pode apontar para registro de outro profissional:
 *    SIM. Os ids são visíveis na vitrine (fila) e no painel; qualquer
 *    chamador com Auth + PIN apaga qualquer linha das 4 tabelas.
 * 8. `service_role`: usado (bypassa o RLS) e NADA no código impedia o
 *    acesso cruzado — a chave de serviço confia no servidor, e o
 *    servidor não verificava dono.
 * 9. Registro inexistente: o delete não falha (0 linhas afetadas, sem
 *    erro) — indistinguível de sucesso. Id inválido: rejeitado pelo Zod
 *    antes do handler. Não autorizado: não havia como distinguir.
 * 10. Chamada direta à server function: permanecia protegida só por
 *     Auth + PIN — ou seja, por duas credenciais que NÃO provam
 *     autorização sobre o registro.
 *
 * Regra da ORDEM 14 §3: autenticação válida + PIN válido NÃO equivalem
 * a autorização sobre qualquer registro. Como a autorização por
 * profissional não pode ser provada com a estrutura atual, as 4
 * exclusões estão BLOQUEADAS — não mantidas abertas por compatibilidade.
 *
 * Reativação (todas as condições, nesta ordem): migration de identidade
 * aplicada → `professional_id` nas tabelas + backfill → membership
 * resolvida no servidor (`getMyAccessContext`) → `authorizeOperation`
 * com `professionalId` validado → verificação de dono no delete
 * (`.eq("professional_id", professionalId)`) → testes adversariais A/B.
 */
const BLOCKED_MESSAGE =
  "FEATURE_DISABLED: exclusão operacional bloqueada até a identidade por profissional (ORDEM 14 §3).";

function blockedDelete(table: string): never {
  throw new Error(`${BLOCKED_MESSAGE} Tabela: ${table}.`);
}

export const removeQueueEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_queue"));

export const cancelAgendaEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_agenda"));

export const rejectPendingRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_pendentes"));

export const deleteReviewEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_reviews"));

/**
 * Outras exclusões destrutivas — BLOQUEADAS (ORDEM 14 §4).
 *
 * Mesma razão das 4 acima: sem `professional_id` nas tabelas e sem
 * membership no remoto, o servidor não pode provar que o registro (ou
 * o arquivo no Storage) pertence ao profissional do ator. Inclui
 * `completeAndNext` (apaga a primeira entrada da fila ao concluir o
 * atendimento) e as exclusões de mídia (apagam arquivo no Storage +
 * linha na tabela). O store chama estas funções ANTES de qualquer
 * escrita — enquanto bloqueadas, nada é apagado nem movido.
 *
 * Reativação: mesmas condições das 4 exclusões (identity →
 * `professional_id` + backfill → membership → verificação de dono).
 * Na reativação, a server function deve apagar o arquivo no Storage
 * (via service_role) E a linha, na mesma operação.
 */
export const deletePortfolioEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_portfolio"));

export const deleteStoryEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_stories"));

export const deleteHighlightEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_highlights"));

export const deleteHighlightMediaEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DeleteByIdSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async () => blockedDelete("chefe_highlight_media"));

export const completeAndNextRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    throw new Error(
      `${BLOCKED_MESSAGE} Operação: concluir atendimento (chefe_queue + chefe_state).`,
    );
  });
