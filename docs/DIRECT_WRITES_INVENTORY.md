# Inventário das escritas diretas do cliente (ORDEM 13 §5)

Levantamento completo das operações de escrita que o cliente (navegador)
executa direto no Supabase com a chave anônima, em 2026-12-11. Fonte:
`src/lib/chefe-store.ts` (34 escritas), `src/lib/push-client.ts` (1),
server functions e rotas. Leituras diretas não estão neste inventário
(a vitrine lê as mesmas tabelas anonimamente — por desenho, até o RLS
fechar; ver docs/RLS_CLOSURE_PLAN.md).

Legenda — Decisão:
- **SERVIDOR**: migrada para server function.
- **BLOQUEADA**: operação destrutiva bloqueada por falta de autorização por profissional (ORDEM 14 §3/§4).
- **PIN_SESSION_ONLY**: continua direta; a única autorização é a sessão PIN compartilhada — sem prova por profissional; migração obrigatória antes da operação multi-profissional.
- **PREPARADO**: substituição desenhada, não implementada (dependência anotada).
- **LEGÍTIMO**: escrita pública por desenho, mantida com validação/rate limit no servidor.
- **ABERTA**: continua direta; o fechamento depende da camada de dados (RLS).

## Escritas migradas na ORDEM 13 e reclassificadas na ORDEM 14

| Operação | Tabela/recurso | Origem | Identidade | Risco | Decisão |
|---|---|---|---|---|---|
| `addToQueue` | `chefe_queue` insert | vitrine (cliente anônimo) | nenhuma | spam de entradas falsas na fila | SERVIDOR — `addQueueEntry` (Zod + 10/min/IP); ver docs/CHECKIN_AUDIT.md (sem idempotência; corrida na posição) |
| `removeClient` | `chefe_queue` delete | painel | nenhuma | apagar a entrada de outro cliente pelo console | **BLOQUEADA (ORDEM 14 §3)** — `removeQueueEntry` lança FEATURE_DISABLED; ver docs/DELETE_AUTHORIZATION_AUDIT.md |
| `recusarPendente` | `chefe_pendentes` delete | painel | nenhuma | apagar solicitação de outro cliente | **BLOQUEADA (ORDEM 14 §3)** — `rejectPendingRequest` lança FEATURE_DISABLED |
| `pedirEncaixe` | `chefe_pendentes` insert | vitrine (cliente anônimo) | nenhuma | spam de encaixes falsos | SERVIDOR — `requestFitIn` (Zod + 10/min/IP); ver docs/CHECKIN_AUDIT.md |
| `bookAgenda` | `chefe_agenda` insert | vitrine (cliente anônimo) | nenhuma | agendamentos falsos em massa | SERVIDOR — `bookAgendaEntry` (Zod + 10/min/IP); ver docs/CHECKIN_AUDIT.md |
| `cancelAgenda` | `chefe_agenda` delete | painel | nenhuma | cancelar agendamento de outro cliente | **BLOQUEADA (ORDEM 14 §3)** — `cancelAgendaEntry` lança FEATURE_DISABLED |
| `deleteReview` | `chefe_reviews` delete | painel | nenhuma | apagar avaliação de outro cliente | **BLOQUEADA (ORDEM 14 §3)** — `deleteReviewEntry` lança FEATURE_DISABLED |

## Escritas que continuam diretas

| Operação | Tabela/recurso | Origem | Identidade | Risco | Decisão |
|---|---|---|---|---|---|
| `resetDemo` | `chefe_state` + `chefe_status_salao` + `chefe_queue` | painel | sessão dupla | reset sem autorização | SERVIDOR desde a ORDEM 12; RPC transacional preparado na ORDEM 13 (§3); classificação de erro do fallback endurecida na ORDEM 14 (§8) |
| `setStatus` | `chefe_state` update | painel | nenhuma | alterar status do salão | PIN_SESSION_ONLY — server fn com membership após a identidade; risco residual declarado (ORDEM 14 §4) |
| `setPessoasNoSalao` | `chefe_status_salao` upsert | painel | nenhuma | alterar lotação | PIN_SESSION_ONLY — idem |
| `incPresencial` / `decPresencial` | `chefe_state` update | painel | nenhuma | alterar contador presencial | PIN_SESSION_ONLY — idem |
| `startCut` | `chefe_state` update | painel | nenhuma | avançar etapa do atendimento | PIN_SESSION_ONLY — idem |
| `completeAndNext` | `chefe_queue` delete + `chefe_state` update | painel | nenhuma | concluir atendimento e remover cliente | **BLOQUEADA (ORDEM 14 §4)** — `completeAndNextRequest` lança FEATURE_DISABLED antes de qualquer escrita |
| `addTenMinutes` | `chefe_state` update | painel | nenhuma | estender atendimento | PIN_SESSION_ONLY — idem |
| `reorderQueue` | `chefe_queue` update (N) | painel | nenhuma | reordenar a fila de outro profissional | PIN_SESSION_ONLY — server fn com lista validada de ids (uuid) + membership após a identidade |
| `aceitarPendente` | `chefe_queue` insert + `chefe_pendentes` delete | painel | nenhuma | aceitar solicitação (2 escritas) | **BLOQUEADA (ORDEM 14 §4)** — `acceptPendingRequest` lança FEATURE_DISABLED |
| `confirmAgenda` | `chefe_agenda` update | painel | nenhuma | confirmar agendamento de outro cliente | PIN_SESSION_ONLY — server fn (sessão dupla) + membership após a identidade |
| `markAgendaNotified` | `chefe_agenda` update | painel (sistema) | nenhuma | marcar notificação de saída | PIN_SESSION_ONLY — idem |
| `updateProfile` | `chefe_profile` upsert | painel | nenhuma | reescrever perfil/identidade do profissional | PIN_SESSION_ONLY — server fn com Zod + membership (depende da migração de identidade) |
| `saveReview` | `chefe_reviews` insert/update | painel + vitrine | nenhuma | avaliação falsa / edição de avaliação alheia | PIN_SESSION_ONLY — server fn pública com Zod + rate limit (insert) e com sessão dupla (update) + membership após a identidade |
| `uploadPortfolio` / `deletePortfolio` | Storage upload + `chefe_portfolio` insert / Storage remove + delete | painel | nenhuma | upload de arquivo arbitrário; apagar mídia alheia | upload: PIN_SESSION_ONLY (URL assinada após a identidade); **delete: BLOQUEADA (ORDEM 14 §4)** — `deletePortfolioEntry` lança FEATURE_DISABLED |
| `uploadStory` / `deleteStory` | Storage + `chefe_stories` | painel | nenhuma | idem | upload: PIN_SESSION_ONLY; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `saveHighlight` / `deleteHighlight` / `createHighlight` | `chefe_highlights` | painel | nenhuma | alterar destaques | save/create: PIN_SESSION_ONLY; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `uploadHighlightMedia` / `deleteHighlightMedia` | Storage + `chefe_highlight_media` | painel | nenhuma | idem | upload: PIN_SESSION_ONLY; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `uploadHighlightCover` | Storage + `chefe_highlights` update | painel | nenhuma | trocar capa de destaque | PIN_SESSION_ONLY — idem |
| `push-client` subscribe | `chefe_push_subscriptions` upsert (onConflict endpoint) | vitrine (cliente) | nenhuma | inscrição de endpoint arbitrário | LEGÍTIMO — escrita pública por desenho (o cliente inscreve o próprio dispositivo); o fechamento real é a policy de Storage/RLS + `professional_id` na inscrição (migration candidata) |

## Storage

- Bucket `chefe-media` (`public=false`). Uploads pelo cliente com a chave anônima: `portfolio/`, `stories/`, `highlights/` (UUID aleatório + extensão do arquivo — sem validação de tipo/tamanho no cliente além de `file.type`).
- Remoções diretas pelo cliente (`storage.remove([path])`) com o path vindo do estado local.
- Desenho preparado (não implementado): server function `requestUpload` — valida tipo/tamanho, gera URL assinada com path `professional_id/<uuid>.<ext>` e expiração curta; o insert na tabela de mídia só aceita o path gerado pelo servidor. Depende da migração de identidade (`professional_id`).
- Até lá: o bucket continua com policies abertas (V-04). Nenhum arquivo foi apagado ou movido nesta ordem.

## O que continua vulnerável (honesto)

O RLS remoto continua aberto (V-03/V-04): **qualquer** escrita desta
tabela pode ser feita direto via PostgREST com a chave anônima,
independentemente do caminho da aplicação — inclusive as operações
BLOQUEADAS acima (o bloqueio é no caminho da aplicação; a camada de
dados só fecha com a migration candidata de RLS). As 7 migrações da
ORDEM 13 fecharam o caminho da aplicação para os check-ins; a ORDEM 14
bloqueou o caminho da aplicação para as 10 operações destrutivas (4
exclusões + aceite + concluir + 4 exclusões de mídia). O fechamento real
é a migration candidata de RLS (docs/RLS_CLOSURE_PLAN.md) — que exige
backup confirmado + migração de identidade aplicada + primeiro
profissional vinculado.

As operações marcadas PIN_SESSION_ONLY continuam autorizadas só pela
sessão PIN compartilhada — sem prova por profissional. Isso é um risco
residual DECLARADO, não uma proteção apresentada como adequada: a
migração delas para server functions com membership é pré-condição da
operação multi-profissional (ver docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md).

## Testes

`src/lib/operational-writes.test.ts` (esquemas + proteção estática das
server functions) e `src/lib/chefe-store.test.ts` (o store chama as
server functions e não emite `insert`/`delete` direto nas 7 operações).
