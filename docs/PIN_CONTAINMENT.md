# PIN legado — auditoria de contenção (ORDEM 10)

Auditoria por leitura de código + testes. Nenhum dado real foi acessado.

## O que o PIN libera (rotas)

| Rota | Como o PIN libera |
|---|---|
| `/painel` e todas as sub-rotas (`/painel/*`) | `ProfessionalAuthGate` → modo `legacy-pin` → `PinLock` envolve `PanelLayout` + `Outlet` |
| `/painel/` (Visão geral legada) | `PinLock` próprio em `painel/index.tsx` (segunda camada) |
| Demais rotas (`/`, `/descobrir`, `/acompanhar`, `/login`, `/redefinir-senha`) | Públicas — o PIN não é necessário nem relevante |

## O que o PIN consegue executar (operações)

**Via interface do painel legado** (após desbloqueio): todas as operações do
`useChefeStore` — alterar status, fila (adicionar/remover/reordenar/chamar),
agenda, perfil, portfólio, stories, avaliações, `resetDemo` (apaga a fila
inteira, V-08). Essas operações usam o **cliente Supabase anônimo direto**,
sem passar por server function e sem verificar a sessão do PIN no dado.

**Via server functions protegidas por `requireChefeSession`** (sessão do PIN):

| Server function | Arquivo | Efeito |
|---|---|---|
| `configAssistantChat` | `config-ai.functions.ts` | Assistente de IA do painel — **BLOQUEADA na ORDEM 13 §4** (FEATURE_DISABLED; sem chamadores). Antes: `runSQL` removido na ORDEM 11 (V-07) |
| `translateDailyInstruction` | `instruction-ai.functions.ts` | Tradução de instrução diária (LLM) — **BLOQUEADA na ORDEM 13 §4** (FEATURE_DISABLED; sem chamadores) |
| `broadcastPush` | `push.functions.ts` | Envio de push para inscritos — **BLOQUEADA na ORDEM 13 §4** (FEATURE_DISABLED; sem chamadores; envio em massa sem delimitação) |

## O que o PIN NÃO consegue

- **Não contorna `requireSupabaseAuth`.** O middleware valida o JWT via
  `getClaims` no servidor; o cookie do PIN é irrelevante ali. `getMyAccessContext`
  e `switchProfessional` exigem sessão Supabase válida — o PIN não produz uma.
- **Não acessa vínculos profissionais.** `professional_members` não existe no
  remoto e a leitura passa pelo cliente com escopo do usuário autenticado.
- **Não há endpoint que confie apenas no estado local do PIN** — após a
  contenção abaixo. Antes dela, havia: o `PinLock` desbloqueava a interface
  localmente (ver "Contenção").

## Contenção implementada nesta ordem (sem quebrar o acesso legado)

**Removido o desbloqueio local (V-01, parcial).** Antes: `PinLock.tsx`
comparava o PIN digitado com o literal no bundle do cliente e desbloqueava
a interface ANTES da resposta do servidor (e mesmo que ela falhasse).
Depois: o literal saiu do componente; o desbloqueio só acontece quando
`chefeLogin` retorna `{ ok: true }` do servidor. Testes em
`src/components/chefe/PinLock.test.tsx`: servidor rejeita → não desbloqueia;
servidor fora do ar → não desbloqueia.

**O que a contenção NÃO resolve (permanece, com evidência):**

1. O PIN continua literal no **servidor** (`chefe-auth.server.ts`) — necessário
   até a aposentadoria do PIN; a remoção quebraria o acesso legado autorizado.
2. A sessão do PIN continua sendo só-expiração HMAC (30 dias, sem usuário,
   sem revogação) — V-02. Roubo do cookie = acesso até expirar.
3. **O PIN nunca protegeu os dados.** As escritas do painel usam o cliente
   anônimo com RLS aberto (V-03): qualquer pessoa com a chave publicável pode
   chamar a API REST do Supabase diretamente, sem PIN. O PIN só protege a
   interface e as 3 server functions acima. A proteção real dos dados depende
   da migração de identidade + RLS (ordem de implantação).
4. `POST /api/public/quick-reply` continua sem autenticação (V-06) — fora do
   escopo desta ordem.
5. `resetDemo` continua destrutivo a um clique (V-08) — fora do escopo desta
   ordem.

## Delimitação final

O PIN autoriza, hoje: ver e operar o painel legado pela interface + chamar as
3 server functions acima. O PIN NÃO autoriza: identidade profissional, vínculos,
isolamento multi-tenant, nem acesso a dados via API autenticada. O PIN não é
autenticação profissional segura e segue marcado como provisório no gate e no
painel.
