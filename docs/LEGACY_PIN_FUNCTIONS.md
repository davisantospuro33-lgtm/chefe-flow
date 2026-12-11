# Funções legadas com PIN — auditoria e bloqueio (ORDEM 13 §4)

Auditoria individual das três server functions protegidas apenas pela
sessão PIN, executada em 2026-12-11. Verificação por leitura de código
e grep em `src/` (o relatório da ORDEM 12 já mapeava as funções; esta
ordem verificou os chamadores).

## Achado central

**Nenhuma das três funções tem chamador na aplicação.** O único arquivo
que importa `config-ai.functions.ts` é o seu teste estático. Nenhum
componente, rota ou store chama `configAssistantChat`,
`translateDailyInstruction` ou `broadcastPush`. Elas só eram alcançáveis
por invocação direta do endpoint RPC com uma sessão PIN válida.

Decisão: **as três foram bloqueadas no servidor** — o handler lança
`FEATURE_DISABLED` como primeira ação, antes de qualquer efeito. O
código anterior foi removido (histórico em git, commit `d618e4f`) e o
que cada função fazia está documentado abaixo. Nenhum fluxo legítimo
foi quebrado (não havia chamadores).

## Matriz por função

### configAssistantChat — WRITE + EXTERNAL_SIDE_EFFECT

| Item | Antes do bloqueio |
|---|---|
| Entrada | `{ messages: ChatMsg[] }`, cast sem validação (sem limite de mensagens/tamanho) |
| Middleware | nenhum (sem `requireSupabaseAuth`) |
| Validação de sessão | `requireChefeSession()` no handler (PIN, HMAC só-expiração, 30 dias) |
| Identidade do solicitante | nenhuma (a sessão PIN não carrega user/professional/role) |
| Operações | chamada ao gateway de IA + tools `updateProfile` / `addReview` / `readProfile` |
| Tabelas acessadas | `chefe_profile` (update), `chefe_reviews` (insert), `chefe_profile` (read) |
| Privilégios | `supabaseAdmin` (service role, contorna RLS) |
| Dados retornados | texto da IA + lista de alterações |
| Efeitos externos | custo de IA por chamada; alteração do perfil público e das avaliações |
| Invocação direta | sim — endpoint RPC + cookie de sessão PIN |
| Após logout/expiração | cookie apagado/expirado → `requireChefeSession` lança; sessão copiada vale até expirar |
| Reutilização de sessão | sim — token HMAC copiável, sem revogação |
| Fora do escopo | um detentor do PIN reescrevia perfil e avaliações e queimava crédito de IA |

Classificação: **WRITE** (perfil/avaliações do singleton) + **EXTERNAL_SIDE_EFFECT** (IA) + **READ_PRIVATE** (perfil com telefone).

### translateDailyInstruction — EXTERNAL_SIDE_EFFECT

| Item | Antes do bloqueio |
|---|---|
| Entrada | `{ raw: string }`, cast sem validação (sem limite de tamanho) |
| Middleware | nenhum |
| Validação de sessão | `requireChefeSession()` no handler |
| Identidade do solicitante | nenhuma |
| Operações | chamada ao gateway de IA (tradução da instrução do dia) |
| Tabelas acessadas | nenhuma direta (o resultado era exibido ao cliente no chat de triagem) |
| Privilégios | só a chave do gateway (servidor) |
| Dados retornados | texto reescrito (`polite`) |
| Efeitos externos | custo de IA; conteúdo visível ao cliente (superfície de injeção) |
| Invocação direta | sim — endpoint RPC + sessão PIN |
| Após logout/expiração | idem à anterior |
| Reutilização de sessão | sim |
| Fora do escopo | um detentor do PIN injetava texto arbitrário na vitrine do cliente |

Classificação: **EXTERNAL_SIDE_EFFECT** (IA + conteúdo visível ao cliente).

### broadcastPush — EXTERNAL_SIDE_EFFECT + ADMIN

| Item | Antes do bloqueio |
|---|---|
| Entrada | `{ title, body, url?, requireInteraction?, tag?, image?, actions?, action_map? }`, cast sem validação |
| Middleware | nenhum |
| Validação de sessão | `requireChefeSession()` no handler |
| Identidade do solicitante | nenhuma |
| Operações | leitura de TODAS as inscrições + `webpush.sendNotification` para cada uma + delete das expiradas |
| Tabelas acessadas | `chefe_push_subscriptions` (select de todas; delete das com 404/410) |
| Privilégios | `supabaseAdmin` (service role) + VAPID (servidor) |
| Dados retornados | `{ sent: number }` |
| Efeitos externos | **notificação push para todos os usuários inscritos** |
| Invocação direta | sim — endpoint RPC + sessão PIN |
| Após logout/expiração | idem às anteriores |
| Reutilização de sessão | sim |
| Fora do escopo | um detentor do PIN enviava qualquer título/corpo/URL para todos os usuários, sem confirmação, sem rate limit, repetível à vontade |
| Risco de exposição de conteúdo privado | o corpo da notificação era arbitrário; nenhum dado privado era lido, mas qualquer conteúdo podia ser empurrado para todos |

Classificação: **EXTERNAL_SIDE_EFFECT** + **ADMIN** (envio em massa).
**Nenhuma notificação real foi disparada durante esta auditoria.**

## O que NÃO é proteção (reafirmado)

- O botão/esconderijo na interface: as funções eram invocáveis por RPC direto.
- A sessão PIN: sem identidade, sem revogação, copiável por 30 dias.
- A ausência de chamadores no código: o endpoint continuava exposto.

## Reativação (condições)

Só por ordem expressa, após a migração de identidade, com:

1. `requireSupabaseAuth` (identidade validada) + membership (autorização por operação).
2. Validação Zod da entrada (limites de tamanho e formato).
3. Rate limit por usuário (nunca só por IP).
4. Para `broadcastPush`: destinatário delimitado por profissional/segmento, confirmação explícita e idempotência.
5. Auditoria server-side da operação (docs/ADMIN_AUDIT_ARCHITECTURE.md).

## Testes

`src/lib/legacy-pin-functions.test.ts`: bloqueio estático das três
funções + prova de ausência de chamadores em `src/` (varredura de
arquivos, excluindo os próprios módulos e os testes).
`src/lib/config-ai.test.ts`: allowlist de tools preservada + bloqueio.
