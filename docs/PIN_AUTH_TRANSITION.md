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
| Reset da demo | sim | sim (dual) | não configurada | MIGRADO — servidor, RPC transacional preparado (§3) |
| Exclusões operacionais (4) | sim | sim (dual) | não configurada | MIGRADO — servidor (§5) |
| Check-in público (3) | não | não (público) | — | PÚBLICO POR DESENHO — Zod + rate limit (§5) |
| Atendente pública | não | não (público) | — | PÚBLICO POR DESENHO — Zod + rate limit (ORDEM 12) |
| Assistente de configuração (`configAssistantChat`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Tradução da instrução (`translateDailyInstruction`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Envio de push (`broadcastPush`) | sim | não | — | **BLOQUEADA** (§4) — sem chamadores |
| Laboratório (`/ceo`) | não | sim (owner) | — | PRONTO — `OWNER_NOT_CONFIGURED` até o dono configurar |

## O que pode migrar sem alteração remota (já migrado)

- Reset da demo e exclusões operacionais: sessão dupla (Auth + PIN).
  O PIN continua como segunda credencial de transição, mas nenhuma
  dessas operações depende só dele.
- Check-in e atendente: públicos por desenho, com validação e rate limit.

## O que depende da migration de identidade

1. **Remover o segundo PinLock da Visão geral**: a página legada usa
   `useChefeStore` com a chave anônima. Remover o PIN antes de migrar
   as escritas da página para server functions deixaria a página sem
   proteção. Ordem: aplicar migration → migrar as escritas restantes
   (§5, PREPARADO) → remover o PinLock → remover o PIN do servidor.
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
