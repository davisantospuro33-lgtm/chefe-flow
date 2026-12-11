# CEO CHEFE — Prontidão para implantação (ORDEM 13 §12)

Documento único do estado real de implantação. **Nenhum item está
aprovado até que a evidência exigida exista.** Nada aqui pede senha ou
token no chat. Backup não é marcado como confirmado por documentação.

Legenda de status: ✅ APROVADO · 🟡 PENDENTE · 🔴 BLOQUEADO.

## 1. Backup e recuperação — 🔴 BLOQUEADO

- **Evidência necessária:** no painel do Supabase, a tela de backups/PITR
  mostrando retenção e o último backup recuperável, ou um teste de
  restore documentado em staging. Ver docs/BACKUP_AUDIT.md.
- **Responsável:** dono (acesso ao painel do Supabase/Lovable).
- **Dependência:** nenhuma — é o pré-requisito de tudo o mais.
- **Procedimento:** abrir o painel do projeto Supabase → Database →
  Backups; registrar plano, retenção e data do último backup. Sem
  inventar procedimento de provedor: se o painel não mostrar, o status
  segue RECOVERY_NOT_CONFIRMED.
- **Critério de aprovação:** evidência de backup recuperável (não só
  "existe documentação").
- **Bloqueio atual:** RECOVERY_NOT_CONFIRMED (ORDEM 06/10/12/13).

## 2. Migração de identidade — 🟡 PENDENTE

- **Evidência necessária:** `supabase_migrations.schema_migrations`
  contendo `20261209000000` + teste de login do primeiro profissional.
- **Responsável:** dono (autorização expressa) + executor da ordem.
- **Dependência:** backup confirmado (item 1).
- **Procedimento:** aplicar `supabase/migrations/20261209000000_identity_foundation.sql`
  no remoto (ordem futura, com autorização expressa); verificar as 4
  tabelas + helpers + view `professionals_public`.
- **Critério:** migration registrada + `is_professional_member` funcional
  no remoto + login do profissional resolvendo membership.
- **Bloqueio atual:** aguardando backup + autorização expressa.

## 3. Primeiro profissional — 🟡 PENDENTE

- **Evidência necessária:** usuário em `auth.users` + linha em
  `professional_members` com role owner + login no `/painel` via Auth.
- **Responsável:** dono (criação no painel do Supabase — ver
  docs/FIRST_PROFESSIONAL.md; a senha nunca vai para o chat).
- **Dependência:** item 2 aplicado.
- **Procedimento:** criar/convidar o usuário no painel do Supabase,
  confirmar e-mail, vincular ao profissional (service-role, após a
  migration).
- **Critério:** login real no painel com a identidade nova, sem PIN.
- **Bloqueio atual:** nenhum usuário profissional criado; login ao vivo
  BLOCKED_WITH_EVIDENCE (ORDEM 10).

## 4. Configuração do proprietário — 🟡 PENDENTE

- **Evidência necessária:** rota `/ceo` abrindo o Laboratório (status
  `owner`) no Preview, sem `OWNER_NOT_CONFIGURED`.
- **Responsável:** dono (configuração no servidor — ver docs/CEO_CHEFE_LAB.md).
- **Dependência:** acesso ao ambiente do servidor (Vercel/Lovable).
- **Procedimento:** definir a variável do proprietário no servidor com o
  user id do dono (nunca no chat, nunca no cliente).
- **Critério:** `/ceo` acessível só pelo dono; qualquer outro usuário
  autenticado recebe `not_owner`.
- **Bloqueio atual:** variável não configurada no servidor.

## 5. RLS — 🔴 BLOQUEADO (preparado, não aplicado)

- **Evidência necessária:** policies restritivas no remoto + testes
  positivos/negativos ao vivo (anon não escreve; membro não vê o outro).
- **Responsável:** dono (autorização expressa) + executor da ordem.
- **Dependência:** itens 1, 2, 3 + todas as escritas do store migradas
  para server functions + `push-client.ts` enviando `professional_id` +
  uploads por URL assinada.
- **Procedimento:** aplicar `20261211000001_rls_closure_candidate.sql`
  em staging, rodar a matriz de testes, depois no remoto (ordem futura).
  Rollback em `..._candidate.rollback.sql`. Ver docs/RLS_CLOSURE_PLAN.md.
- **Critério:** 48 policies abertas removidas; leitura pública só de
  publicados; escrita só de membros no próprio profissional.
- **Bloqueio atual:** RLS remoto CONFIRMED_OPEN (ORDEM 06); migration
  candidata preparada e testada localmente (PGlite 8/8).

## 6. Storage — 🔴 BLOQUEADO (preparado, não aplicado)

- **Evidência necessária:** policies do bucket `chefe-media`
  restritivas no remoto + upload assinado funcionando.
- **Responsável:** dono + executor da ordem.
- **Dependência:** itens 1, 2, 3 + fluxo de upload por URL assinada com
  caminho `<professional_id>/...`.
- **Procedimento:** junto com o item 5 (a migration candidata já inclui
  as policies de Storage). Objetos legados (`portfolio/...`) ficam
  invisíveis até migração de paths — pendência registrada.
- **Critério:** anon lê só objetos de profissionais publicados; membro
  escreve só no próprio diretório.
- **Bloqueio atual:** 4 policies abertas no remoto (ORDEM 06).

## 7. RPC administrativo — 🟡 PENDENTE (remoção preparada)

- **Evidência necessária:** `pg_proc` sem `chefe_admin_exec_sql`.
- **Responsável:** dono (autorização expressa) + executor da ordem.
- **Dependência:** item 1 (backup) + confirmação de que nenhum processo
  fora do repo usa o RPC.
- **Procedimento:** a migration candidata (item 5) já inclui
  `DROP FUNCTION public.chefe_admin_exec_sql(text)`. Ver docs/RPC_AUDIT.md.
- **Critério:** função ausente no remoto; nenhum chamador no código.
- **Bloqueio atual:** função existe no remoto; EXECUTE restrito a
  postgres + service_role (ORDEM 12); nenhum uso legítimo no código.

## 8. PIN legado — 🟡 PENDENTE (contido, não eliminado)

- **Evidência necessária:** nenhum fluxo dependendo do PIN (gate sem
  modo legado) + sessão de 30 dias eliminada.
- **Responsável:** executor da ordem (após itens 2 e 3).
- **Dependência:** identidade aplicada + primeiro profissional vinculado
  + escritas restantes migradas.
- **Procedimento:** remover o segundo `PinLock` da Visão geral legada,
  retirar o literal do servidor e o cookie `chefe_session`. Ver
  docs/PIN_AUTH_TRANSITION.md e docs/PIN_CONTAINMENT.md.
- **Critério:** login só via Supabase Auth; PIN sem nenhum caminho.
- **Bloqueio atual:** PIN ainda existe (V-01/V-02); literal do cliente
  removido (ORDEM 10); 3 funções legadas bloqueadas (ORDEM 13 §4).

## 9. Server functions — 🟡 PENDENTE (parcial)

- **Evidência necessária:** matriz de funções com autorização por
  função, sem cast-validator nas críticas.
- **Responsável:** executor da ordem.
- **Dependência:** item 2 (para as que exigem membership).
- **Procedimento:** ver docs/ADMIN_FUNCTIONS_MATRIX.md e
  docs/LEGACY_PIN_FUNCTIONS.md. Migradas na ORDEM 13: reset (RPC +
  fallback), 4 exclusões, 3 check-ins. Bloqueadas: configAssistantChat,
  translateDailyInstruction, broadcastPush.
- **Critério:** nenhuma função crítica sem middleware/validação; nenhuma
  operação destrutiva por sessão PIN sozinha.
- **Bloqueio atual:** escritas PREPARADO no inventário ainda diretas
  (status/state, agenda confirm, portfolio/stories/highlights, push
  upsert) — ver docs/DIRECT_WRITES_INVENTORY.md.

## 10. Auditoria persistente — 🟡 PENDENTE (camada preparada)

- **Evidência necessária:** tabela `admin_audit_log` no remoto com
  linhas escritas pelo servidor + leitura restrita.
- **Responsável:** executor da ordem (após item 5).
- **Dependência:** migration candidata (item 5) aplicada.
- **Procedimento:** o escritor `src/lib/server-audit.ts` já existe e
  está ligado ao reset; a tabela é criada pela migration candidata.
  Ver docs/ADMIN_AUDIT_ARCHITECTURE.md.
- **Critério:** trilha escrita só pelo servidor, com ator validado,
  operação, recurso, resultado e correlação; sem segredos.
- **Bloqueio atual:** tabela ausente no remoto; log local não é trilha oficial.

## 11. Rate limiting distribuído — 🔴 BLOQUEADO (por desenho, local)

- **Evidência necessária:** limite compartilhado entre instâncias
  (ex.: Upstash) com teste de 2 instâncias.
- **Responsável:** dono (decisão de infra) + executor.
- **Dependência:** provedor de rate limit externo (não existe no projeto).
- **Procedimento:** ver docs/RATE_LIMIT_AUDIT.md. Limites atuais são
  em memória/por processo (quick-reply 5/min, atendente 10/min,
  check-ins 10/min) — suficientes para conter abuso casual, sem fingir
  proteção distribuída.
- **Critério:** limite aplicado por IP em todas as instâncias.
- **Bloqueio atual:** sem infra distribuída no projeto; `x-forwarded-for`
  manipulável.

## 12. Preview — 🟡 PENDENTE

- **Evidência necessária:** Preview da branch com o Laboratório e o
  painel abrindo sem erro.
- **Responsável:** dono (acesso ao projeto Vercel do CEO CHEFE).
- **Dependência:** acesso Vercel do projeto chefe-flow (não confirmado
  via API — só o projeto do CHEFE CORE é visível).
- **Procedimento:** deploy de Preview da branch
  `feature/ceo-chefe-command-center` (sem tocar Production).
- **Critério:** Preview acessível e funcional.
- **Bloqueio atual:** projeto Vercel do CEO CHEFE sem acesso confirmado.

## 13. Testes ao vivo — 🔴 BLOQUEADO

- **Evidência necessária:** os 8 testes de aceitação da ORDEM 06
  executados no Preview/remoto (perfil, preço, pausa, disponibilidade,
  solicitação, isolamento, realtime, persistência).
- **Responsável:** dono + executor.
- **Dependência:** itens 1–4 e 12.
- **Procedimento:** executar a matriz no ambiente real com o primeiro
  profissional.
- **Critério:** 8/8 com evidência reproduzível.
- **Bloqueio atual:** nenhum teste ao vivo executado.

## 14. Rollback — 🟡 PENDENTE (documentado)

- **Evidência necessária:** scripts de rollback validados em staging.
- **Responsável:** executor da ordem.
- **Dependência:** itens 5 e 2 (para validar os rollbacks).
- **Procedimento:** rollback da migration candidata em
  `..._candidate.rollback.sql` (restaura as 48 policies abertas; o RPC
  não é restaurado automaticamente; o backfill não é desfeito).
  Rollback da migration de identidade: documentado em
  docs/IDENTITY_MIGRATION.md.
- **Critério:** rollback aplicado em staging sem perda de dados.
- **Bloqueio atual:** rollbacks preparados, não testados no remoto.
