# Auditoria de autorização das quatro exclusões (ORDEM 14 §3)

Data: 11/12/2026. Base: `877aff6` (ORDEM 13). Arquivos auditados:
`src/lib/operational-delete.functions.ts`, `src/lib/operational-delete.ts`,
`src/lib/chefe-store.ts`, `src/integrations/supabase/auth-middleware.ts`,
`src/lib/chefe-auth.server.ts`, `src/lib/identity.ts`,
`src/lib/authorization.ts`, `src/lib/membership.ts`.

## Veredicto

**As 4 exclusões (`removeQueueEntry`, `cancelAgendaEntry`,
`rejectPendingRequest`, `deleteReviewEntry`) NÃO provam autorização por
profissional — e foram BLOQUEADAS nesta ordem.** A ORDEM 13 as migrou
para o servidor (sessão dupla), mas sessão dupla não é autorização por
profissional. Nenhuma operação destrutiva fica aberta por compatibilidade.

## As 10 perguntas, respondidas por operação

As 4 funções compartilham o mesmo caminho (`deleteById` → `supabaseAdmin`
`.delete().eq("id", id)`), então as respostas valem para as 4 — a única
diferença é a tabela fixa no código.

| # | Pergunta | Resposta (as 4) |
|---|---|---|
| 1 | Como o JWT é validado? | `requireSupabaseAuth` (middleware): Bearer obrigatório, 3 partes, `supabase.auth.getClaims(token)` no servidor, exige `claims.sub`, injeta `context.userId`. Prova QUE o chamador é um usuário Auth. |
| 2 | Como a sessão PIN é validada e expira? | `requireChefeSession` no handler: cookie `chefe_session` = `{expiry}.{HMAC-SHA256(expiry, SESSION_SECRET)}`. Expiração em 30 dias, sem usuário/profissional/papel/id de sessão, sem revogação. O PIN é um literal compartilhado de 4 dígitos (toda a equipe usa o mesmo). Sessão copiada vale até expirar. |
| 3 | Qual identidade representa o ator? | NENHUMA registrada. O handler nem recebia o `context.userId` do middleware — apagava só com o id, sem saber quem apagou. |
| 4 | Como o profissional ativo é identificado? | Não é. Não existe "profissional ativo" na operação. |
| 5 | Como a autorização do ator sobre aquele profissional é comprovada? | NÃO é comprovada. Não há vínculo para validar: `professional_members` não existe no remoto; `getMyAccessContext` retorna `NOT_CONFIGURED`. |
| 6 | Como a propriedade do registro excluído é verificada no servidor? | NÃO é verificada. O delete é `.eq("id", id)` sem nenhuma condição de dono. |
| 7 | O id recebido pode apontar para registro de outro profissional? | SIM. Os ids são visíveis na vitrine (fila) e no painel. Qualquer chamador com Auth + PIN apaga qualquer linha das 4 tabelas. |
| 8 | A função usa `service_role` e como impede acesso cruzado? | SIM, usa `supabaseAdmin` (bypassa o RLS). NADA impedia o acesso cruzado: o `service_role` confia no servidor, e o servidor não verificava dono. |
| 9 | Registros inexistentes / não autorizados / IDs inválidos? | Inexistente: o delete não falha (0 linhas, sem erro) — indistinguível de sucesso. Não autorizado: não havia como distinguir. ID inválido: rejeitado pelo Zod (`DeleteByIdSchema`, uuid) antes do handler. |
| 10 | Chamadas diretas à server function permanecem protegidas? | Só por Auth + PIN — duas credenciais que NÃO provam autorização sobre o registro. Uma chamada direta com sessão válida apagava qualquer registro. |

## Por tabela

| Função | Tabela | Risco específico |
|---|---|---|
| `removeQueueEntry` | `chefe_queue` | Apagar a entrada de outro cliente da fila (id visível na vitrine). |
| `cancelAgendaEntry` | `chefe_agenda` | Cancelar agendamento de outro cliente (id visível no painel). |
| `rejectPendingRequest` | `chefe_pendentes` | Apagar solicitação de encaixe alheia. |
| `deleteReviewEntry` | `chefe_reviews` | Apagar avaliação de outro cliente. |

## O que foi feito (ORDEM 14)

1. As 4 funções lançam `FEATURE_DISABLED` como primeira ação no handler
   (o middleware `requireSupabaseAuth` continua: chamada anônima direta
   recebe `Unauthorized`; chamada autenticada direta recebe o bloqueio
   explícito).
2. O store continua chamando as funções — o erro propaga e os 4 pontos de
   chamada (`AgendaAdmin`, `AgendaBooking`, `SortableQueue`,
   `painel/index.tsx`) mostram o bloqueio com `toast.error`, sem toast de
   sucesso falso. O `painel/index.tsx` chamava `aceitarPendente` /
   `recusarPendente` sem `await` e exibia sucesso imediato — corrigido
   (await + try/catch).
3. `deleteReview` não tem chamador em `.tsx` (só o método do store) — o
   bloqueio na função cobre chamadas diretas.

## Reativação (todas as condições, nesta ordem)

1. Migration de identidade aplicada (backup + autorização expressa).
2. `professional_id` nas 4 tabelas + backfill (migration candidata RLS).
3. Membership resolvida no servidor (`getMyAccessContext`).
4. `authorizeOperation` com `professionalId` validado no servidor.
5. Verificação de dono no delete (`.eq("professional_id", professionalId)`)
   e distinção entre inexistente (0 linhas → erro explícito) e não
   autorizado (denied explícito).
6. Testes adversariais A/B (profissional A tentando excluir registro de B
   → negado) executados no ambiente com a migration aplicada.

## O que NÃO é proteção (reafirmado)

- Sessão dupla (Auth + PIN) — prova autenticação, não autorização.
- Tabela fixa no código — impede trocar a tabela, não o registro.
- Zod no id — valida formato, não dono.
- Botão escondido / confirmação na UI — a proteção real é só no servidor.
