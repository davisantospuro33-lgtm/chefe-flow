# Plano de fechamento de RLS (ORDEM 13 §7)

Preparação completa e testável do fechamento das 12 tabelas `chefe_*`
e do Storage. **Nada aplicado remotamente.** A migration candidata é
`supabase/migrations/20261211000001_rls_closure_candidate.sql`; o
rollback é `..._candidate.rollback.sql`.

## Correção de auditoria anterior

A ORDEM 12 (docs/SCALE_AUDIT.md) afirmava que as 16 migrations
legadas não criavam índices secundários. **Errado**: existem 2 —
`chefe_agenda_scheduled_at_idx` e
`chefe_highlight_media_highlight_idx`. O doc de escala foi corrigido
nesta ordem.

## Auditoria por tabela

| Tabela | Coluna que identifica o profissional | Relação com organização | Operações necessárias | Policies atuais | Grants (anon/authenticated) | Código que depende dela | Público | Privado |
|---|---|---|---|---|---|---|---|---|
| `chefe_state` | nenhuma → `professional_id` (candidata) | via professional → organization | select público; update membro | 3 abertas (read/write/update) | 7 privilégios (incl. TRUNCATE/TRIGGER/REFERENCES) | store: setStatus, inc/dec, startCut, completeAndNext, addTenMinutes; resetDemo (servidor) | status/etapa do salão | `instrucoes_do_chefe` (texto exibido ao cliente — público por desenho, mas editável só por membro) |
| `chefe_status_salao` | nenhuma → `professional_id` | idem | select público; upsert membro | 3 abertas (`salao_*_all`) | 7 privilégios | store: setPessoasNoSalao; resetDemo (servidor) | lotação | — |
| `chefe_profile` | nenhuma → `professional_id` | idem | select público via view; all membro | 3 abertas | SELECT/INSERT/UPDATE (sem DELETE) + excessos | store: updateProfile; atendente (só price/duration); configAssistantChat (bloqueada) | username, bio, avatar, preço, duração, avaliação, cortes, saudação | phone_official, latitude, longitude, endereco |
| `chefe_queue` | nenhuma → `professional_id` | idem | select público; insert via servidor; delete/update membro | 4 abertas | 7 privilégios | store: addToQueue (servidor), removeClient (servidor), reorderQueue, aceitarPendente | nome + posição (por desenho) | phone (visível no estado da página — limitação conhecida; a view pública futura deve omiti-lo) |
| `chefe_agenda` | nenhuma → `professional_id` | idem | select via view pública; insert via servidor; all membro | 4 abertas | 7 privilégios | store: bookAgenda (servidor), cancelAgenda (servidor), confirmAgenda, markAgendaNotified | horário + status (view) | nome, telefone |
| `chefe_pendentes` | nenhuma → `professional_id` | idem | insert via servidor; all membro | 4 abertas | 7 privilégios | store: pedirEncaixe (servidor), aceitarPendente, recusarPendente (servidor) | nada | nome, telefone, referência |
| `chefe_portfolio` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: upload/deletePortfolio | mídia publicada | — |
| `chefe_stories` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: upload/deleteStory | mídia publicada | — |
| `chefe_highlights` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: save/delete/createHighlight, uploadHighlightCover | destaques publicados | — |
| `chefe_highlight_media` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas ("Public * highlight media") | 7 privilégios | store: upload/deleteHighlightMedia | mídia publicada | — |
| `chefe_reviews` | nenhuma → `professional_id` | idem | select público; insert via servidor; all membro | 4 abertas | 7 privilégios | store: saveReview, deleteReview (servidor) | avaliações publicadas | — |
| `chefe_push_subscriptions` | nenhuma → `professional_id` | idem | insert público (inscrição); select/delete membro | 3 abertas (read/insert/delete, sem update) | 7 privilégios | push-client: subscribe (upsert por endpoint); broadcastPush (bloqueada) | nada | endpoint, chaves p256dh/auth |

**Nenhuma tabela pode receber policy segura sem remodelagem?** Não —
todas recebem `professional_id` (a remodelagem É a migration
candidata). A única tabela com dependência adicional é
`chefe_push_subscriptions`: a inscrição precisa do `professional_id`
do profissional visitado, que o `push-client.ts` ainda não envia —
o código do cliente precisa dessa alteração antes da aplicação
(mudança pequena, documentada no checklist de implantação).

## Storage

| Item | Estado |
|---|---|
| Bucket | `chefe-media`, `public=false` (ORDEM 06) |
| Policies atuais | 4 abertas (`chefe media public read/insert/update/delete`, `USING (bucket_id = 'chefe-media')`) |
| Caminhos | `portfolio/<uuid>.<ext>`, `stories/<uuid>.<ext>`, `highlights/<uuid>.<ext>` — sem identificação do dono |
| Dono do objeto | nenhum hoje → convenção candidata `<professional_id>/<uuid>.<ext>` |
| Leitura | pública (objetos de profissionais publicados) |
| Criação/atualização/exclusão | só membros, no próprio diretório (policy com guarda de UUID via CASE) |

## Sequência de aplicação (ordem obrigatória)

1. Backup recuperável confirmado.
2. Migração de identidade aplicada (20261209000000).
3. Primeiro profissional criado e vinculado.
4. Todas as escritas do store migradas para server functions (as 7 da ORDEM 13 + as PREPARADO do inventário) — senão o painel quebra.
5. `push-client.ts` passa a enviar `professional_id` na inscrição.
6. Uploads por URL assinada (caminho `<professional_id>/...`).
7. Aplicar a migration candidata (20261211000001) em staging, rodar os testes positivos/negativos, depois no remoto.
8. Remover o RPC `chefe_admin_exec_sql` (já na candidata, passo g).
9. Validar ao vivo: vitrine pública funciona, painel do profissional funciona, profissional B não vê nada de A, anon não escreve.

## Testes (locais, PGlite)

`src/lib/rls-closure-candidate.test.ts`: aplica a migration de
identidade + tabelas mínimas + a candidata; prova: anon lê só o
publicado, anon não escreve, membro lê/escreve só o próprio,
estranho não vê nada, views públicas sem dados privados, backfill
só com exatamente um profissional, RPC removido, `admin_audit_log`
com RLS e sem leitura anon. **Não prova o remoto** (schema legado
completo e Storage real só existem no Supabase).

## Matriz de impacto

| Grupo afetado | Impacto da aplicação |
|---|---|
| Vitrine pública | passa a ler via policies de publicado + views (perfil/agenda). O `phone` da fila continua visível (limitação documentada — a view pública da fila é evolução futura). |
| Painel profissional | passa a exigir membership; as escritas diretas restantes quebram se não migradas antes (por isso a ordem). |
| Check-in / atendente | sem mudança (já passam pelo servidor, service_role contorna o RLS). |
| Push | a inscrição precisa do `professional_id` (alteração no cliente). |
| Storage | uploads antigos (`portfolio/...`) ficam invisíveis para o público (fora da convenção nova) até migração de paths — documentado como pendência. |
| Dados legados | backfill só com exatamente um profissional; com mais de um, as linhas ficam NULL e invisíveis até atribuição manual. |
