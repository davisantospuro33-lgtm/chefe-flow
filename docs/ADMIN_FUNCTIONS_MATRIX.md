# Matriz de funções administrativas — ORDEM 12 (§5)

Auditoria adversarial da ORDEM 11. Data: 2026-12-10. Base: `99bcbb8`.

Regra: nenhuma função é considerada protegida apenas porque seu botão está
escondido. Cada operação privilegiada precisa verificar identidade e
autorização **no servidor**. Legenda: **APROVADA** = proteção independente
comprovada; **PARCIAL** = proteção existe, mas fraca ou incompleta;
**ABERTA** = sem proteção no servidor (por desenho ou por débito conhecido);
**BLOQUEADA** = operação removida/bloqueada.

## Server functions e rotas

| Operação | Camada | Autenticação | Autorização | Resultado |
|---|---|---|---|---|
| `getCeoAccess` (acesso ao Laboratório) | server fn | Supabase JWT (`requireSupabaseAuth`, `getClaims`) | user id vs `CEO_CHEFE_OWNER_USER_ID` no servidor | APROVADA |
| `getMyAccessContext` (contexto profissional) | server fn | Supabase JWT | vínculos via `professional_members` (tabela ausente → `NOT_CONFIGURED`) | APROVADA (infra pendente) |
| `switchProfessional` (troca de profissional) | server fn | Supabase JWT | `professionalId` validado contra vínculos no servidor | APROVADA |
| `requestDemoReset` (reset da demo) | server fn | Supabase JWT + sessão PIN (`requireChefeSession`) | dupla sessão + `{ confirmed: true }` + não-produção, tudo no servidor | APROVADA (ORDEM 12 §4) |
| `removeQueueEntry` / `cancelAgendaEntry` / `rejectPendingRequest` / `deleteReviewEntry` (exclusões operacionais) | server fn | Supabase JWT (middleware) — chamada anônima direta recebe `Unauthorized` | NENHUMA por profissional: Auth + PIN não provam dono do registro (ver docs/DELETE_AUTHORIZATION_AUDIT.md) | **BLOQUEADA** — ORDEM 14 §3: handler lança FEATURE_DISABLED; reativação exige identity + `professional_id` + membership + verificação de dono |
| `acceptPendingRequest` (aceite de pendente) | server fn | Supabase JWT (middleware) | NENHUMA por profissional: insert + delete sem dono verificável | **BLOQUEADA** — ORDEM 14 §4: handler lança FEATURE_DISABLED; mesmas condições de reativação das exclusões |
| `addQueueEntry` / `requestFitIn` / `bookAgendaEntry` (check-ins públicos) | server fn | nenhuma (público por desenho) | nenhuma (público por desenho) | ABERTA POR DESENHO — Zod + rate limit 10/min/IP (ORDEM 13 §5); destino é o singleton (sem `professional_id`); **dedup** por telefone / (nome, referência) / (telefone, horário), **futuro** e **horário de funcionamento** validados no servidor (ORDEM 15 §5); sem idempotência por chave; posição com corrida (max+1 sem transação). Ver docs/CHECKIN_AUDIT.md |
| `setPanelStatus`, `setPessoasNoSalao`, `incPresencial`, `decPresencial`, `startCut`, `addTenMinutes`, `reorderQueue`, `confirmAgenda`, `markAgendaNotified`, `updateProfile`, `createHighlight` (operações do painel) | server fn | Supabase JWT + sessão PIN (`requireChefeSession`) | **dupla sessão** — não prova autorização por profissional (ver docs/CEO_CHEFE_OPERATIONAL_SECURITY_MATRIX.md §1) | PARCIAL — migradas da escrita direta anônima na ORDEM 15 §4 (Zod estrito, alvo fixo no servidor, contadores computados no servidor, auditoria best-effort). Estritamente mais forte que antes; **não** é autorização por profissional |
| `saveReviewRequest` / `saveHighlightRequest` | server fn | Supabase JWT (middleware) | NENHUMA | **BLOQUEADA** — ORDEM 15 §4: sem chamadores na aplicação; escrita privilegiada sem autorização por profissional |
| `requestMediaUpload` / `registerMediaEntry` (uploads de mídia) | server fn | Supabase JWT + sessão PIN | dupla sessão | PARCIAL — ORDEM 15 §7: URL assinada emitida pelo servidor (tipo/tamanho/contentType validados, path gerado no servidor) + verificação de existência do objeto antes do registro; exclusões de mídia seguem BLOQUEADAS (ORDEM 14 §4) |
| `subscribePush` (inscrição de push) | server fn | nenhuma (público por desenho) | nenhuma (pública por desenho) | ABERTA POR DESENHO — ORDEM 15 §4: Zod + rate limit 10/min/IP no servidor (antes: upsert direto anônimo). Segue sem `professional_id` — dependência para a candidata RLS |
| `configAssistantChat` (assistente do painel) | server fn | nenhuma (handler lança FEATURE_DISABLED) | — | **BLOQUEADA** — ORDEM 13 §4: sem chamadores; PIN não era autorização suficiente |
| `translateDailyInstruction` (instrução diária) | server fn | nenhuma (handler lança FEATURE_DISABLED) | — | **BLOQUEADA** — ORDEM 13 §4: sem chamadores |
| `broadcastPush` (push para clientes) | server fn | nenhuma (handler lança FEATURE_DISABLED) | — | **BLOQUEADA** — ORDEM 13 §4: envio em massa sem delimitação; sem chamadores |
| `atendentePublicaChat` (atendente pública) | server fn | nenhuma (pública por desenho) | nenhuma (pública por desenho) | ABERTA POR DESENHO — endurecida na ORDEM 12: Zod (20 msgs / 2000 chars), rate limit 10/min/IP, contexto sem nomes de clientes nem perfil inteiro |
| `chefeLogin` / `chefeLogout` / `chefeCheckSession` | server fn | PIN (login) / cookie HMAC (sessão) | — | PARCIAL — credencial legada em transição (V-01/V-02) |
| `POST /api/public/quick-reply` | rota API | nenhuma (pública por desenho) | nenhuma | ABERTA POR DESENHO — Zod + rate limit 5/min/IP (ORDEM 11); sem allowlist fechada porque o emissor legítimo é externo e desconhecido |

## Operações fora de server functions (client-side direto no banco)

| Operação | Camada | Autenticação | Autorização | Resultado |
|---|---|---|---|---|
| Escritas do `useChefeStore` (fila, agenda, perfil, portfólio, status, reviews, stories) | cliente → PostgREST (chave anônima) | nenhuma | nenhuma | ABERTA — RLS `USING (true)` (V-03, CONFIRMED_OPEN). **ORDEM 15: o store não emite mais nenhuma escrita direta de tabela** — as 7 operações da ORDEM 13 (4 exclusões + aceite bloqueados na ORDEM 14; 3 check-ins via servidor) e as operações do painel (migradas para server functions na ORDEM 15 §4/§7) e as 2 escritas sem chamador (bloqueadas na ORDEM 15 §4) saíram do caminho direto. Restam no cliente: **leituras** (`hydrate`/`subscribe`) e uploads via **URL assinada** (o token é a autorização) — e o código legado abaixo das chamadas bloqueadas, inalcançável enquanto bloqueado (ver docs/DIRECT_WRITES_INVENTORY.md). Fechamento depende da ordem de RLS/migração (ver docs/LEGACY_RLS_MAP.md) |
| Leituras da vitrine (`chefe_*`) | cliente → PostgREST (chave anônima) | nenhuma | nenhuma | ABERTA POR DESENHO — dados da vitrine são públicos; dados privados não podem existir nessas tabelas até o isolamento |
| `chefe_admin_exec_sql` (RPC remoto) | banco (SECURITY DEFINER) | só `postgres` + `service_role` (verificado remoto em 2026-12-10) | nenhuma no RPC (SQL arbitrário por desenho) | ABERTA — nenhum chamador no código desde a ORDEM 11; remoção remota depende de ordem com backup (docs/SECURITY_DEFINER_REVIEW.md) |

## O que NÃO é proteção

- O botão de Reset escondido atrás do `ConfirmDialog` (UI) — a proteção real é a server fn.
- O `CeoGate` bloquear a rota `/ceo` (UI) — a proteção real é o `getCeoAccess` no servidor; qualquer chamada direta sem sessão falha no middleware.
- O `ContextSwitcher` trocar de modo (UI) — não altera identidade nem permissões (ver §9 do relatório).
- Filtros client-side de dados — nunca tratados como segurança.

## Débitos que permanecem (não resolvidos nesta ordem)

1. PIN como credencial profissional (V-01/V-02): sessão HMAC só-expiração, 30 dias, sem revogação. A aposentadoria completa depende da migração + primeiro profissional vinculado.
2. RLS aberto nas `chefe_*` (V-03) e Storage (V-04): qualquer cliente com a chave anônima escreve direto. Fechamento é ordem remota com backup confirmado.
3. `chefe_admin_exec_sql` remoto: EXECUTE restrito a `postgres`/`service_role` (verificado), mas a função existe e executa SQL arbitrário para quem tem a chave de serviço.
