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

> **Atualização ORDEM 15 (§4/§7) — 11/12/2026.** O store não emite mais
> nenhuma escrita direta de tabela. As linhas abaixo, antes
> `PIN_SESSION_ONLY`, migraram para server functions com dupla sessão
> (JWT + PIN) — **não** é autorização por profissional; a migração para
> membership é o próximo passo após a identidade. As linhas marcadas
> **BLOQUEADA** não mudaram. O que resta de escrita direta no cliente:
> leituras (`hydrate`/`subscribe`) e uploads via URL assinada (o token é
> a autorização) — e o código legado abaixo das chamadas bloqueadas,
> inalcançável enquanto bloqueado.
>
> **Atualização ORDEM 16 — 13/12/2026.** Mídia: o banco guarda o
> **caminho** do objeto (não mais URL assinada de 5 anos); a leitura
> resolve via `resolveMediaUrls` (pública só para pasta pública, TTL
> 1 h) com cache no cliente. Check-ins: schemas `strict` +
> `idempotencyKey`; RPC transacional e índices únicos são candidatos
> não aplicados — o caminho atual segue sequencial declarado. Push:
> pública registrada, sem associação escolhida pelo cliente.

| Operação | Tabela/recurso | Origem | Identidade | Risco | Decisão |
|---|---|---|---|---|---|
| `resetDemo` | `chefe_state` + `chefe_status_salao` + `chefe_queue` | painel | sessão dupla | reset sem autorização | SERVIDOR desde a ORDEM 12; RPC transacional preparado na ORDEM 13 (§3); classificação de erro do fallback endurecida na ORDEM 14 (§8) |
| `setStatus` | `chefe_state` update | painel | sessão dupla | alterar status do salão | **SERVIDOR (ORDEM 15 §4)** — `setPanelStatus`; resíduo: dupla sessão não prova profissional |
| `setPessoasNoSalao` | `chefe_status_salao` upsert | painel | sessão dupla | alterar lotação | **SERVIDOR (ORDEM 15 §4)** — `setPessoasNoSalao`; idem |
| `incPresencial` / `decPresencial` | `chefe_state` update | painel | sessão dupla | alterar contador presencial | **SERVIDOR (ORDEM 15 §4)** — contador computado no servidor (dec não passa de 0) |
| `startCut` | `chefe_state` update | painel | sessão dupla | avançar etapa do atendimento | **SERVIDOR (ORDEM 15 §4)** — etapa `max(atual, 2)` no servidor |
| `completeAndNext` | `chefe_queue` delete + `chefe_state` update | painel | nenhuma | concluir atendimento e remover cliente | **BLOQUEADA (ORDEM 14 §4)** — `completeAndNextRequest` lança FEATURE_DISABLED antes de qualquer escrita |
| `addTenMinutes` | `chefe_state` update | painel | sessão dupla | estender atendimento | **SERVIDOR (ORDEM 15 §4)** — +10 no servidor |
| `reorderQueue` | `chefe_queue` update (N) | painel | sessão dupla | reordenar a fila de outro profissional | **SERVIDOR (ORDEM 15 §4)** — conjunto validado (`validateReorderSet`) antes de qualquer escrita |
| `aceitarPendente` | `chefe_queue` insert + `chefe_pendentes` delete | painel | nenhuma | aceitar solicitação (2 escritas) | **BLOQUEADA (ORDEM 14 §4)** — `acceptPendingRequest` lança FEATURE_DISABLED |
| `confirmAgenda` | `chefe_agenda` update | painel | sessão dupla | confirmar agendamento de outro cliente | **SERVIDOR (ORDEM 15 §4)** — linha verificada antes (`reserva não encontrada`) |
| `markAgendaNotified` | `chefe_agenda` update | painel (sistema) | sessão dupla | marcar notificação de saída | **SERVIDOR (ORDEM 15 §4)** — idem |
| `updateProfile` | `chefe_profile` upsert | painel | sessão dupla | reescrever perfil/identidade do profissional | **SERVIDOR (ORDEM 15 §4)** — Zod por campo + mapa só para colunas reais |
| `saveReview` | `chefe_reviews` insert/update | painel + vitrine | nenhuma | avaliação falsa / edição de avaliação alheia | **BLOQUEADA (ORDEM 15 §4)** — `saveReviewRequest` lança FEATURE_DISABLED; sem chamadores na aplicação |
| `uploadPortfolio` / `deletePortfolio` | Storage upload + `chefe_portfolio` insert / Storage remove + delete | painel | sessão dupla (upload) | upload de arquivo arbitrário; apagar mídia alheia | upload: **SERVIDOR (ORDEM 15 §7)** — URL assinada + registro com verificação de existência; **delete: BLOQUEADA (ORDEM 14 §4)** — `deletePortfolioEntry` lança FEATURE_DISABLED |
| `uploadStory` / `deleteStory` | Storage + `chefe_stories` | painel | sessão dupla (upload) | idem | upload: **SERVIDOR (ORDEM 15 §7)**; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `saveHighlight` / `deleteHighlight` / `createHighlight` | `chefe_highlights` | painel | sessão dupla (create) | alterar destaques | **save: BLOQUEADA (ORDEM 15 §4)** — sem chamadores; **create: SERVIDOR (ORDEM 15 §4)** — `order_index` lido no servidor; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `uploadHighlightMedia` / `deleteHighlightMedia` | Storage + `chefe_highlight_media` | painel | sessão dupla (upload) | idem | upload: **SERVIDOR (ORDEM 15 §7)** — destaque verificado antes do registro; **delete: BLOQUEADA (ORDEM 14 §4)** |
| `uploadHighlightCover` | Storage + `chefe_highlights` update | painel | sessão dupla | trocar capa de destaque | **SERVIDOR (ORDEM 15 §7)** — destaque verificado antes do registro |
| `push-client` subscribe | `chefe_push_subscriptions` upsert (onConflict endpoint) | vitrine (cliente) | nenhuma | inscrição de endpoint arbitrário; `clientName` declarado | **SERVIDOR (ORDEM 15 §4)** — `subscribePush` pública registrada (ORDEM 16 §5), Zod strict rejeita associação injetada; associação futura derivada no servidor (candidata 20261213000002) |

## Storage

- Bucket `chefe-media` (`public=false`). **ORDEM 15 §7:** uploads pelo
  cliente agora usam URL assinada emitida pelo servidor
  (`requestMediaUpload` → `uploadToSignedUrl` → `registerMediaEntry`):
  o servidor valida tipo (extensão + contentType), tamanho (10 MB imagem
  / 100 MB vídeo) e gera o path (`portfolio/` | `stories/` | `highlights/` |
  `avatar/` | `bancada/` + `<uuid>.<ext>`); o cliente não escolhe o path.
  O registro na tabela só acontece depois de o servidor verificar a
  existência do objeto (`storage.list`) e criar a URL de download
  assinada (5 anos — mesmo comportamento anterior, bucket privado).
- Remoções diretas pelo cliente (`storage.remove([path])`) existem só no
  código legado abaixo das chamadas bloqueadas (ORDEM 14 §4) — inalcançável
  enquanto bloqueado.
- Desenho preparado (não implementado): path `professional_id/<uuid>.<ext>`
  e expiração curta; depende da migração de identidade (`professional_id`).
- Até lá: o bucket continua com policies abertas (V-04). Nenhum arquivo foi apagado ou movido nesta ordem.

## O que continua vulnerável (honesto)

O RLS remoto continua aberto (V-03/V-04): **qualquer** escrita desta
tabela pode ser feita direto via PostgREST com a chave anônima,
independentemente do caminho da aplicação — inclusive as operações
BLOQUEADAS acima (o bloqueio é no caminho da aplicação; a camada de
dados só fecha com a migration candidata de RLS). As 7 migrações da
ORDEM 13 fecharam o caminho da aplicação para os check-ins; a ORDEM 14
bloqueou o caminho da aplicação para as 10 operações destrutivas (4
exclusões + aceite + concluir + 4 exclusões de mídia); a ORDEM 15
migrou o caminho da aplicação para as operações do painel (11 + uploads
+ push) e bloqueou as 2 escritas sem chamador (`saveReview`,
`saveHighlight`). O fechamento real é a migration candidata de RLS
(docs/RLS_CLOSURE_PLAN.md) — que exige backup confirmado + migração de
identidade aplicada + primeiro profissional vinculado.

As operações migradas na ORDEM 15 continuam autorizadas só pela sessão
dupla (Auth + PIN compartilhado) — sem prova por profissional. Isso é um
risco residual DECLARADO, não uma proteção apresentada como adequada: a
migração delas para server functions com membership é pré-condição da
operação multi-profissional (ver docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md).

## Testes

`src/lib/operational-writes.test.ts` (esquemas + proteção estática das
server functions), `src/lib/panel-operations.test.ts` (validação e
migração do painel), `src/lib/chefe-store.test.ts` (o store chama as
server functions e não emite escrita direta de tabela nas operações
migradas/bloqueadas) e `src/lib/checkin-integrity.test.ts` (check-ins).
