# Plano de fechamento de RLS (ORDEM 13 §7)

Preparação completa e testável do fechamento das 12 tabelas `chefe_*`
e do Storage. **Nada aplicado remotamente.** A migration candidata é
`supabase/migrations/20261211000001_rls_closure_candidate.sql`; o
rollback é `..._candidate.rollback.sql`.

## Atualização ORDEM 14 (§6/§7) — rollback semântico e correções

- **Comparação semântica do rollback (PROVEN, teste PGlite):** as 48
  `CREATE POLICY` originais foram extraídas das 16 migrations legadas e
  comparadas campo a campo (nome, tabela, comando, roles, USING, WITH CHECK)
  com as 48 restaurações do rollback: **48/48, 0 divergentes**. O teste
  `src/lib/rls-closure-candidate.test.ts` ("rollback semântico") prova a
  restauração exata de policies **e grants** (snapshot de `pg_policies` +
  `information_schema.role_table_grants` antes da candidata, comparado após
  o rollback).
- **Correção de grant encontrada na ORDEM 14:** a candidata revoga
  `all on chefe_profile / chefe_agenda from anon` além de
  TRUNCATE/TRIGGER/REFERENCES, mas o rollback da ORDEM 13 restaurava só
  TRUNCATE/TRIGGER/REFERENCES — anon ficaria sem SELECT/INSERT/UPDATE em
  profile e sem privilégio nenhum em agenda. O rollback ganhou as duas
  linhas de restauração (com DELETE incluído, porque o estado vivo
  pré-candidata tinha o grant DELETE para anon em profile — grant ≠ policy).
- **Classificação do rollback: PARCIAL por desenho.** Não restaurado:
  `chefe_admin_exec_sql` (removido pela candidata; recriar do histórico se
  algum dia for preciso); colunas/índices `professional_id` permanecem
  (inofensivos sob policies abertas); backfill não é desfeito. Policies +
  grants: restauração exata.
- **Correção `admin_audit_log` (§7):** o escritor server-side
  (`src/lib/server-audit.ts`) insere uma coluna `detail` que a tabela
  candidata não tinha (só `context jsonb`) — a auditoria falharia sempre
  com WRITE_FAILED e nunca persistiria. A candidata ganhou
  `detail text`. Ver `docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md` (§7/§9).
- **Operações destrutivas bloqueadas (ORDEM 14 §3/§4):** as 4 exclusões,
  o aceite, o concluir/próximo e as 4 exclusões de mídia passam por server
  functions que lançam `FEATURE_DISABLED` — a tabela abaixo foi atualizada
  para refletir o bloqueio (antes dizia "servidor" como se estivessem
  ativas). Reativação exige migration de identidade aplicada + membership +
  checagem de propriedade + testes A/B (ver
  `docs/DELETE_AUTHORIZATION_AUDIT.md` e `docs/CHECKIN_AUDIT.md`).

## Atualização ORDEM 15 (§4/§5/§7) — escritas do painel no servidor

- **O store não emite mais escrita direta de tabela.** As operações do
  painel (11 + uploads + push) migraram para server functions com dupla
  sessão (JWT + PIN) em `src/lib/panel-operations.functions.ts`; as
  escritas sem chamador (`saveReview`, `saveHighlight`) foram
  **bloqueadas** (total de bloqueadas no caminho da aplicação: 12).
  A tabela abaixo foi atualizada; a classificação `PIN_SESSION_ONLY`
  **não existe mais no caminho da aplicação** — a barreira atual é a
  dupla sessão, que **não** é autorização por profissional.
- **Check-ins (§5):** dedup por telefone / (nome, referência) /
  (telefone, horário), futuro e horário de funcionamento validados no
  servidor. A posição segue com corrida (`max+1` sem transação) e a
  idempotência segue por checagem prévia (sem chave/constraint).
- **Uploads (§7):** o fluxo de URL assinada está implementado — mas com
  **paths legados** (`portfolio/`, `stories/`, `highlights/`, `avatar/`,
  `bancada/` + `<uuid>.<ext>`), não `<professional_id>/...`. A URL
  assinada é emitida pelo servidor (service_role), então o upload não
  passa pelas policies de Storage; a leitura pública via URL assinada
  também não passa pelo RLS. O passo 6 da sequência (paths por
  profissional) continua pendente e só faz sentido após B + primeiro
  profissional.
- **Compatibilidade da candidata com o código ORDEM 15:** as operações
  migradas usam `supabaseAdmin` (service_role, contorna RLS) — a
  candidata não as quebra. O `subscribePush` via servidor continua sem
  `professional_id`: o passo 5 da sequência (enviar `professional_id`)
  continua pendente e é pré-condição da aplicação. O escritor de
  auditoria (`server-audit.ts`) já tem a coluna `detail` na candidata
  (corrigido na ORDEM 14) e as server functions do painel o chamam
  (`panel.registerMedia:*`, `panel.setStatus`, etc.) — a trilha só
  persiste após a candidata ser aplicada (`admin_audit_log`).

## Atualização ORDEM 16 (§2/§3/§4/§5/§7) — compatibilidade revisada

- **Novas candidatas (nenhuma aplicada):** timezone
  (`20261213000000`), integridade de check-ins (`20261213000001`:
  `idempotency_key` + índices únicos parciais + RPC
  `chefe_queue_enqueue`), associação push (`20261213000002`:
  `professional_id`/`user_id`/`device_label`/`updated_at`).
- **Colunas novas não quebram a candidata RLS:** as policies são por
  linha; `timezone`/`idempotency_key` são aditivas. A view
  `chefe_profile_public` não expõe `timezone` (não é privado, mas não é
  necessário na vitrine).
- **FK duplicada evitada:** a candidata RLS e a de associação push
  adicionam `professional_id` em `chefe_push_subscriptions` com
  `if not exists`. Se a RLS rodar primeiro, a FK inline já existe com
  nome automático — o guard da candidata push procura qualquer FK sobre
  a coluna, não só o nome dela. O backfill da candidata RLS associa as
  inscrições legadas quando há exatamente um profissional.
- **RPC de fila:** `chefe_queue_enqueue` é SECURITY DEFINER com EXECUTE
  só para service_role (mesmo padrão do reset); a candidata RLS não o
  remove (só `chefe_admin_exec_sql`). Residual: o RPC e os check-ins
  inserem **sem `professional_id`** — após o fechamento RLS com 2+
  profissionais, linhas novas ficariam NULL e invisíveis para membros.
  O destino profissional precisa vir do contexto do servidor na fase
  multi-profissional (nunca do payload do cliente).
- **Mídia (§2):** o banco passou a guardar caminho; `resolveMediaUrls`
  assina pastas públicas via service_role (contorna Storage RLS por
  desenho, TTL 1 h). Após o fechamento, paths legados continuam
  resolvíveis pela rota pública — despublicar o profissional não revoga
  caminho já conhecido. Evolução: resolução checar publicado via
  convenção `<professional_id>/...` (passo 6).
- **Push (§5):** `subscribePush` continua pública e **sem associação**
  — o cliente não envia `professional_id` (schema strict rejeita). O
  passo 5 abaixo foi corrigido: quem associa é o servidor, a partir do
  contexto validado, não o `push-client.ts`.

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
| `chefe_queue` | nenhuma → `professional_id` | idem | select público; insert via servidor; delete/update membro | 4 abertas | 7 privilégios | store: addToQueue (servidor, dedup ORDEM 15), removeClient (**BLOQUEADA** ORDEM 14), reorderQueue (servidor, ORDEM 15), aceitarPendente (**BLOQUEADA** ORDEM 14) | nome + posição (por desenho) | phone (visível no estado da página — limitação conhecida; a view pública futura deve omiti-lo) |
| `chefe_agenda` | nenhuma → `professional_id` | idem | select via view pública; insert via servidor; all membro | 4 abertas | 7 privilégios | store: bookAgenda (servidor, dedup + futuro + horário ORDEM 15), cancelAgenda (**BLOQUEADA** ORDEM 14), confirmAgenda (servidor, ORDEM 15), markAgendaNotified (servidor, ORDEM 15) | horário + status (view) | nome, telefone |
| `chefe_pendentes` | nenhuma → `professional_id` | idem | insert via servidor; all membro | 4 abertas | 7 privilégios | store: pedirEncaixe (servidor, dedup ORDEM 15), aceitarPendente (**BLOQUEADA** ORDEM 14), recusarPendente (**BLOQUEADA** ORDEM 14) | nada | nome, telefone, referência |
| `chefe_portfolio` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: uploadPortfolio (servidor, URL assinada ORDEM 15), deletePortfolio (**BLOQUEADA** ORDEM 14) | mídia publicada | — |
| `chefe_stories` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: uploadStory (servidor, URL assinada ORDEM 15), deleteStory (**BLOQUEADA** ORDEM 14) | mídia publicada | — |
| `chefe_highlights` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas | 7 privilégios | store: saveHighlight (**BLOQUEADA** ORDEM 15), deleteHighlight (**BLOQUEADA** ORDEM 14), createHighlight (servidor, ORDEM 15), uploadHighlightCover (servidor, URL assinada ORDEM 15) | destaques publicados | — |
| `chefe_highlight_media` | nenhuma → `professional_id` | idem | select público; all membro | 4 abertas ("Public * highlight media") | 7 privilégios | store: uploadHighlightMedia (servidor, URL assinada ORDEM 15), deleteHighlightMedia (**BLOQUEADA** ORDEM 14) | mídia publicada | — |
| `chefe_reviews` | nenhuma → `professional_id` | idem | select público; insert via servidor; all membro | 4 abertas | 7 privilégios | store: saveReview (**BLOQUEADA** ORDEM 15), deleteReview (**BLOQUEADA** ORDEM 14) | avaliações publicadas | — |
| `chefe_push_subscriptions` | nenhuma → `professional_id` | idem | insert público (inscrição); select/delete membro | 3 abertas (read/insert/delete, sem update) | 7 privilégios | push-client: subscribe (upsert por endpoint); broadcastPush (bloqueada) | nada | endpoint, chaves p256dh/auth |

**Nenhuma tabela pode receber policy segura sem remodelagem?** Não —
todas recebem `professional_id` (a remodelagem É a migration
candidata). A única tabela com dependência adicional é
`chefe_push_subscriptions`: a inscrição precisa do `professional_id`
do profissional visitado, derivado **no servidor** do contexto validado
(ORDEM 16 §5 — o cliente não envia nem escolhe associação). As colunas
estão na candidata 20261213000002; a derivação no servidor é
pré-condição da aplicação.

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
4. Todas as escritas do store migradas para server functions com membership
   (as 7 da ORDEM 13, das quais 4 foram **bloqueadas** na ORDEM 14 por falta
   de prova de autorização por profissional, + as operações do painel,
   migradas para server functions com **dupla sessão** na ORDEM 15 §4/§7 —
   a troca da dupla sessão por membership é o passo que falta aqui) — senão
   o painel quebra. As 12 operações bloqueadas só reativam após a migration
   de identidade + membership + testes A/B.
5. Associação push derivada **no servidor** (ORDEM 16 §5: o cliente
   nunca envia `professional_id` — o schema strict rejeita). Aplicar a
   candidata 20261213000002 e fazer `subscribePush` gravar a associação
   a partir do contexto validado (profissional visitado/membership)
   antes da candidata RLS — sem isso, a policy pública de insert
   (`professional_id is not null` + publicado) quebra a inscrição.
6. Uploads por URL assinada (caminho `<professional_id>/...`) — o fluxo de
   URL assinada existe desde a ORDEM 15 §7, mas com paths legados
   (`portfolio/`, `stories/`, etc.); a migração de paths é parte deste passo.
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
completo e Storage real só existem no Supabase). ORDEM 14 acrescentou o
describe "rollback semântico" (48 policies + grants restaurados
exatamente; views e `admin_audit_log` removidos; RPC segue removido —
PARCIAL documentado; colunas `professional_id` permanecem).

## Matriz de impacto

| Grupo afetado | Impacto da aplicação |
|---|---|
| Vitrine pública | passa a ler via policies de publicado + views (perfil/agenda). O `phone` da fila continua visível (limitação documentada — a view pública da fila é evolução futura). |
| Painel profissional | passa a exigir membership; as escritas diretas restantes quebram se não migradas antes (por isso a ordem). |
| Check-in / atendente | sem mudança (já passam pelo servidor, service_role contorna o RLS). |
| Push | a inscrição precisa da associação derivada no servidor (candidata 20261213000002 + contexto); cliente nunca envia o id. |
| Storage | uploads antigos (`portfolio/...`) ficam invisíveis para o público (fora da convenção nova) até migração de paths — documentado como pendência. |
| Dados legados | backfill só com exatamente um profissional; com mais de um, as linhas ficam NULL e invisíveis até atribuição manual. |
