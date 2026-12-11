# Inventário das escritas diretas do cliente (ORDEM 13 §5)

Levantamento completo das operações de escrita que o cliente (navegador)
executa direto no Supabase com a chave anônima, em 2026-12-11. Fonte:
`src/lib/chefe-store.ts` (34 escritas), `src/lib/push-client.ts` (1),
server functions e rotas. Leituras diretas não estão neste inventário
(a vitrine lê as mesmas tabelas anonimamente — por desenho, até o RLS
fechar; ver docs/RLS_CLOSURE_PLAN.md).

Legenda — Decisão:
- **SERVIDOR**: migrada nesta ordem para server function.
- **PREPARADO**: substituição desenhada, não implementada (dependência anotada).
- **LEGÍTIMO**: escrita pública por desenho, mantida com validação/rate limit no servidor.
- **ABERTA**: continua direta; o fechamento depende da camada de dados (RLS).

## Escritas migradas nesta ordem (7)

| Operação | Tabela/recurso | Origem | Identidade | Risco | Decisão |
|---|---|---|---|---|---|
| `addToQueue` | `chefe_queue` insert | vitrine (cliente anônimo) | nenhuma | spam de entradas falsas na fila | SERVIDOR — `addQueueEntry` (Zod + 10/min/IP) |
| `removeClient` | `chefe_queue` delete | painel | nenhuma | apagar a entrada de outro cliente pelo console | SERVIDOR — `removeQueueEntry` (sessão dupla) |
| `recusarPendente` | `chefe_pendentes` delete | painel | nenhuma | apagar solicitação de outro cliente | SERVIDOR — `rejectPendingRequest` (sessão dupla) |
| `pedirEncaixe` | `chefe_pendentes` insert | vitrine (cliente anônimo) | nenhuma | spam de encaixes falsos | SERVIDOR — `requestFitIn` (Zod + 10/min/IP) |
| `bookAgenda` | `chefe_agenda` insert | vitrine (cliente anônimo) | nenhuma | agendamentos falsos em massa | SERVIDOR — `bookAgendaEntry` (Zod + 10/min/IP) |
| `cancelAgenda` | `chefe_agenda` delete | painel | nenhuma | cancelar agendamento de outro cliente | SERVIDOR — `cancelAgendaEntry` (sessão dupla) |
| `deleteReview` | `chefe_reviews` delete | painel | nenhuma | apagar avaliação de outro cliente | SERVIDOR — `deleteReviewEntry` (sessão dupla) |

## Escritas que continuam diretas

| Operação | Tabela/recurso | Origem | Identidade | Risco | Decisão |
|---|---|---|---|---|---|
| `resetDemo` | `chefe_state` + `chefe_status_salao` + `chefe_queue` | painel | sessão dupla | reset sem autorização | SERVIDOR desde a ORDEM 12; RPC transacional preparado na ORDEM 13 (§3) |
| `setStatus` | `chefe_state` update | painel | nenhuma | alterar status do salão | PREPARADO — server fn de status (mesmo padrão das exclusões); depende só de código |
| `setPessoasNoSalao` | `chefe_status_salao` upsert | painel | nenhuma | alterar lotação | PREPARADO — idem |
| `incPresencial` / `decPresencial` | `chefe_state` update | painel | nenhuma | alterar contador presencial | PREPARADO — idem |
| `startCut` | `chefe_state` update | painel | nenhuma | avançar etapa do atendimento | PREPARADO — idem |
| `completeAndNext` | `chefe_queue` delete + `chefe_state` update | painel | nenhuma | concluir atendimento e remover cliente | PREPARADO — server fn composta (delete + update juntos); risco: estado parcial se uma falhar |
| `addTenMinutes` | `chefe_state` update | painel | nenhuma | estender atendimento | PREPARADO — idem |
| `reorderQueue` | `chefe_queue` update (N) | painel | nenhuma | reordenar a fila de outro profissional | PREPARADO — server fn com lista validada de ids (uuid) |
| `aceitarPendente` | `chefe_queue` insert + `chefe_pendentes` delete | painel | nenhuma | aceitar solicitação (2 escritas) | PREPARADO — server fn composta atômica (RPC) ou sequencial fail-fast; risco: insert sem delete duplica o cliente |
| `confirmAgenda` | `chefe_agenda` update | painel | nenhuma | confirmar agendamento de outro cliente | PREPARADO — server fn (sessão dupla) |
| `markAgendaNotified` | `chefe_agenda` update | painel (sistema) | nenhuma | marcar notificação de saída | PREPARADO — server fn (sessão dupla) |
| `updateProfile` | `chefe_profile` upsert | painel | nenhuma | reescrever perfil/identidade do profissional | PREPARADO — server fn com Zod + membership (depende da migração de identidade) |
| `saveReview` | `chefe_reviews` insert/update | painel + vitrine | nenhuma | avaliação falsa / edição de avaliação alheia | PREPARADO — server fn pública com Zod + rate limit (insert) e com sessão dupla (update) |
| `uploadPortfolio` / `deletePortfolio` | Storage upload + `chefe_portfolio` insert / Storage remove + delete | painel | nenhuma | upload de arquivo arbitrário; apagar mídia alheia | PREPARADO — upload por URL assinada via servidor (ver § Storage abaixo) |
| `uploadStory` / `deleteStory` | Storage + `chefe_stories` | painel | nenhuma | idem | PREPARADO — idem |
| `saveHighlight` / `deleteHighlight` / `createHighlight` | `chefe_highlights` | painel | nenhuma | alterar destaques | PREPARADO — server fns (sessão dupla) |
| `uploadHighlightMedia` / `deleteHighlightMedia` | Storage + `chefe_highlight_media` | painel | nenhuma | idem | PREPARADO — idem |
| `uploadHighlightCover` | Storage + `chefe_highlights` update | painel | nenhuma | trocar capa de destaque | PREPARADO — idem |
| `push-client` subscribe | `chefe_push_subscriptions` upsert (onConflict endpoint) | vitrine (cliente) | nenhuma | inscrição de endpoint arbitrário | LEGÍTIMO — escrita pública por desenho (o cliente inscreve o próprio dispositivo); o fechamento real é a policy de Storage/RLS + `professional_id` na inscrição (migration candidata) |

## Storage

- Bucket `chefe-media` (`public=false`). Uploads pelo cliente com a chave anônima: `portfolio/`, `stories/`, `highlights/` (UUID aleatório + extensão do arquivo — sem validação de tipo/tamanho no cliente além de `file.type`).
- Remoções diretas pelo cliente (`storage.remove([path])`) com o path vindo do estado local.
- Desenho preparado (não implementado): server function `requestUpload` — valida tipo/tamanho, gera URL assinada com path `professional_id/<uuid>.<ext>` e expiração curta; o insert na tabela de mídia só aceita o path gerado pelo servidor. Depende da migração de identidade (`professional_id`).
- Até lá: o bucket continua com policies abertas (V-04). Nenhum arquivo foi apagado ou movido nesta ordem.

## O que continua vulnerável (honesto)

O RLS remoto continua aberto (V-03/V-04): **qualquer** escrita desta
tabela pode ser feita direto via PostgREST com a chave anônima,
independentemente do caminho da aplicação. As 7 migrações desta ordem
fecham o caminho da aplicação (o console não alcança mais essas
operações pelo store), mas não a camada de dados. O fechamento real é
a migration candidata de RLS (docs/RLS_CLOSURE_PLAN.md) — que exige
backup confirmado + migração de identidade aplicada + primeiro
profissional vinculado.

## Testes

`src/lib/operational-writes.test.ts` (esquemas + proteção estática das
server functions) e `src/lib/chefe-store.test.ts` (o store chama as
server functions e não emite `insert`/`delete` direto nas 7 operações).
