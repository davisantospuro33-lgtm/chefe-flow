# Transição do PIN para a identidade autenticada (ORDEM 13 §6)

Plano de transição entre o painel legado (PIN) e a fundação de
identidade da ORDEM 09 (Supabase Auth + membership). **Nenhum usuário
ou membership real foi criado. A migration de identidade não foi
aplicada.**

## Matriz de dependências

| Fluxo | Usa PIN | Usa Auth | Membership | Situação |
|---|---|---|---|---|
| Abrir o painel (`/painel`, shell) | sim (modo legado) | sim (gate) | não configurada | TRANSIÇÃO — o gate exige Auth; sem sessão Supabase, oferece o PIN legado |
| Visão geral (página legada) | sim (segundo PinLock) | sim (via gate) | não configurada | TRANSIÇÃO — segundo PinLock removível quando a migration existir e as escritas da página forem via servidor |
| Login profissional (`/login`) | não | sim | não configurada | PRONTO — aguarda a migration para resolver membership |
| Recuperação de senha (`/redefinir-senha`) | não | sim | não configurada | PRONTO |
| Logout | sim (limpa o cookie) | sim (signOut) | — | PRONTO — limpa as duas sessões |
| Troca de profissional (`switchProfessional`) | não | sim | validada no servidor | PRONTO — aguarda a migration |
| Reset da demo | sim | sim (dual) | não configurada | MIGRADO — servidor, RPC transacional preparado (§3); classificação de erro endurecida na ORDEM 14 (§8) |
| Exclusões operacionais (4) | sim | sim (dual) | não configurada | **BLOQUEADAS (ORDEM 14 §3)** — Auth + PIN não provam dono do registro; ver docs/DELETE_AUTHORIZATION_AUDIT.md |
| Aceite de pendente + concluir atendimento + exclusões de mídia (6) | sim | sim (dual, via server fn bloqueada) | não configurada | **BLOQUEADAS (ORDEM 14 §4)** — destrutivas sem autorização por profissional; ver docs/CHECKIN_AUDIT.md |
| Check-in público (3) | não | não (público) | — | PÚBLICO POR DESENHO — Zod strict + rate limit; dedup + futuro + horário no **fuso oficial** (ORDEM 16 §3); idempotência/RPC transacional candidatos, não aplicados (§4); resíduo: destino singleton |
| Operações do painel (11 + uploads) | sim | sim (dual) | não configurada | **MIGRADAS (ORDEM 15 §4/§7)** — server functions com dupla sessão (JWT + PIN), Zod estrito, alvo fixo e contadores no servidor. **Não** é autorização por profissional: a migração para membership é o próximo passo após a identidade |
| `saveReview` / `saveHighlight` | — | sim (dual, via server fn bloqueada) | não configurada | **BLOQUEADAS (ORDEM 15 §4)** — sem chamadores na aplicação; escrita privilegiada sem autorização por profissional |
| Uploads de mídia (portfólio, story, destaque, avatar, bancada) | sim | sim (dual) | não configurada | **MIGRADOS (ORDEM 15 §7)** — URL assinada + registro com verificação de existência; **ORDEM 16 (§2):** banco guarda caminho, leitura com TTL curto (`resolveMediaUrls` pública só para pasta pública); exclusões seguem **BLOQUEADAS (ORDEM 14 §4)** |
| Inscrição de push (`subscribePush`) | não | não (público) | — | PÚBLICO POR DESENHO, registrada (ORDEM 16 §5) — Zod strict + rate limit; cliente não escolhe associação; colunas candidatas prontas, derivação no servidor pendente |
| Atendente pública | não | não (público) | — | PÚBLICO POR DESENHO — Zod + rate limit (ORDEM 12) |
| Assistente de configuração (`configAssistantChat`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Tradução da instrução (`translateDailyInstruction`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Envio de push (`broadcastPush`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Laboratório (`/ceo`) | não | sim (owner) | — | PRONTO — `OWNER_NOT_CONFIGURED` até o dono configurar |

## O que pode migrar sem alteração remota (já migrado)

- Reset da demo: sessão dupla (Auth + PIN). O PIN continua como segunda
  credencial de transição, mas nenhuma dessas operações depende só dele.
- Check-in e atendente: públicos por desenho, com validação e rate limit.
- **Operações do painel (ORDEM 15 §4/§7): sessão dupla no servidor** —
  as escritas da Visão geral e do painel não dependem mais só do PIN em
  UI: o servidor exige JWT + PIN, valida o payload e fixa o alvo. O
  segundo PinLock da Visão geral continua existindo por decisão de
  transição (o gate oferece o PIN legado sem sessão Supabase), mas a
  barreira de escrita já não é a UI.
- As 4 exclusões NÃO migraram de fato na ORDEM 13: a sessão dupla não
  provava autorização por profissional. A ORDEM 14 as bloqueou (ver
  docs/DELETE_AUTHORIZATION_AUDIT.md) — a migração real delas exige a
  identidade aplicada.

## O que depende da migration de identidade

1. **Remover o segundo PinLock da Visão geral**: a página legada usa
   `useChefeStore` com a chave anônima **só para leituras** desde a
   ORDEM 15 (as escritas da página migraram para server functions).
   Remover o PIN antes de migrar as escritas deixaria a página sem
   proteção — esse passo já foi feito. Ordem restante: aplicar migration
   → vincular o primeiro profissional → remover o PinLock → remover o
   PIN do servidor.
2. **Resolver membership no gate**: `getMyAccessContext` hoje retorna
   `NOT_CONFIGURED` (tabela ausente). Com a migration, o gate resolve
   membro/sem-vínculo de verdade.
3. **Autorização por operação**: `authorizeOperation` (ORDEM 09) passa
   a ser aplicada nas server functions com o `professionalId` validado
   no servidor, substituindo a sessão dupla.
4. **Revogação de sessão**: Supabase Auth revoga o refresh token no
   logout; o PIN (HMAC só-expiração, 30 dias) não tem revogação — a
   aposentadoria do PIN elimina o débito V-02.

## Bloqueio explícito (sem quebrar silenciosamente)

- As três funções bloqueadas (§4) lançam `FEATURE_DISABLED` com a
  referência da ordem. Nenhum fluxo da aplicação as chamava, então
  nada visível mudou.
- O modo legado-PIN do gate continua oferecendo o PIN quando não há
  sessão Supabase, com banner de depreciação. As operações que exigem
  sessão dupla falham com mensagem explícita ("sessão profissional
  válida" / "sessão autenticada") em vez de falhar silenciosamente.
- O PIN **não** será removido antes de (1) a migration aplicada,
  (2) o primeiro profissional vinculado e (3) as escritas da Visão
  geral migradas — nesta ordem, por ordem expressa do dono.
