# CEO CHEFE — SEQUÊNCIA DE IMPLANTAÇÃO

> **ORDEM 14 (§10) — 11/12/2026.** Documento de sequência, não de execução.
> Nenhum passo aqui descrito foi executado remotamente. Cada item carrega
> um status: `PROVEN` (provado por evidência reproduzível), `IMPLEMENTED_NOT_VERIFIED`
> (implementado/preparado, sem validação no ambiente real), `BLOCKED` (impedido
> por dependência externa ou decisão pendente) ou `NOT_IMPLEMENTED` (não feito).
> "APROVADO" não é usado: nenhum item com dependência externa não validada
> é tratado como liberado.
>
> Referências: `docs/CEO_CHEFE_DEPLOYMENT_READINESS.md` (checklist de 14 itens,
> ORDEM 13), `docs/FIRST_PROFESSIONAL.md` (procedimento do primeiro profissional),
> `docs/PIN_AUTH_TRANSITION.md` (transição PIN → Auth), `docs/RLS_CLOSURE_PLAN.md`
> (plano de fechamento de RLS), `docs/DELETE_AUTHORIZATION_AUDIT.md` (§3),
> `docs/CHECKIN_AUDIT.md` (§4), `docs/BACKUP_AUDIT.md` (evidência de backup).

---

## 1. Estado real do repositório — PROVEN

| Item | Estado (verificado por API em 11/12/2026) |
|---|---|
| Repositório | `davisantospuro33-lgtm/chefe-flow` (público) |
| Branch autorizada | `feature/ceo-chefe-command-center` |
| HEAD remoto (base ORDEM 14) | `877aff643eed8efc38231ada5a22cee1cd1a102c` — "ORDEM 13: fechamento dos riscos legados…" — 2026-12-11T22:27:49Z |
| Parent do HEAD | **nenhum** (`parents: []`). Os commits de snapshot criados pelo procedimento de push sancionado são **raízes sem pai**. A continuidade entre `d618e4f` (ORDEM 12) e `877aff6` (ORDEM 13) é provada por conteúdo (listas de arquivos, stats, hashes de blob), não por parentesco. Relatórios anteriores que citavam "pai `99bcbb8`" ou "pai `d618e4f`" estavam errados em termos de Git. |
| Estatísticas ORDEM 13 | 2776 adições / 252 remoções / 35 arquivos — idênticas ao diff local `38b8043..HEAD` |
| `main` | `5283111feeea60284048868e74e7647f5961dfde` — intocada por ORDEM 08–14 |
| Produção | `5518d5a` (branch Elite), intocada; nenhum Preview criado para ORDEM 08–13 |
| ORDEM 14 | Trabalho local não commitado na mesma branch; push somente após validação, com cartão de aprovação (lista exata de arquivos + branch) |
| ORDEM 15 | Base remota verificada: `ac48de6362cf030e163797c4157e18351eb1592b` ("ORDEM 14: reconciliação final…", 2026-12-11T23:03:22Z, 1184+/134−, 23 arquivos — idêntico ao diff local `1a92ae6..54d9d95`); blobs conferidos (`operational-delete.functions.ts` `4d6a8a56`, `chefe-store.ts` `ed307164`, `CEO_CHEFE_DEPLOYMENT_SEQUENCE.md` `f16d3d99`); `main` em `5283111`, intocada. O vídeo do protótipo original (~104 s) foi disponibilizado na conversa do ChatGPT, mas **não estava acessível neste chat/workspace** (correção ORDEM 16 §9) — a essência do produto foi registrada a partir da descrição da ordem (§2 A–E) e do código auditado (ver `docs/CEO_CHEFE_PRODUCT_BLUEPRINT.md` §1). Trabalho em 5 commits locais (`7cb4ec0`, `3b2d01d`, `5b662f1`, `0da7213`, `5a8e45e`); push verificado: HEAD remoto `fbe7109b313b8626f124039427dadba9b6936ccd` (2026-12-12T00:09:25Z, 2821+/341−, 21 arquivos — idêntico ao diff local `54d9d95..HEAD`; blobs conferidos: `panel-operations.functions.ts` `b120ea99`, `chefe-store.ts` `e07be3b1`, `CEO_CHEFE_PRODUCT_BLUEPRINT.md` `bbb4ba71`) |
| ORDEM 16 | Base: HEAD remoto lido por `git ls-remote` em 13/12/2026 = `a14312987498665489d5510bc1cf9ba4e1468b43` (push 2 da ORDEM 15 **recebido**; verificação independente **pendente/recusada e não repetida** — `fbe7109` segue o último estado integralmente verificado); `main` em `5283111`, intocada; local em `5a8e45e`, árvore limpa. Correções: mídia classificada sem URL de 5 anos, fuso oficial, idempotência/RPC candidatos, push público registrado, mapa de autorização executável. HEAD final e verificação do push: ver `ORDEM16_relatorio.md` (não registrado aqui para não forçar um segundo push só de documentação) |

**Correções ao relatório da ORDEM 13 (recalculadas a partir da API, não só de texto):**
a) o Gate 1 registrou `d618e4f` como HEAD verificado — `d618e4f` era a **base**; o HEAD final é `877aff6`;
b) o relatório declarou 9 commits e enumerou 10 identificadores — o correto é **10 commits locais** e **1 commit de snapshot remoto**;
c) a relação entre snapshots não é de pai/filho (ver tabela acima).

---

## 2. Ordem correta das operações de identidade — PROVEN (sequência) / BLOCKED (execução)

A sequência abaixo é a ordem tecnicamente correta. Nenhuma etapa foi executada
nesta ordem (nada aplicado remotamente).

```
A  criar/selecionar usuário Auth
│   (Supabase Dashboard — Authentication → Users)
│
├─► F  configurar CEO_CHEFE_OWNER_USER_ID (servidor Vercel, redeploy)
│   └─► G  validar /ceo e o Laboratório (ambiente com o código da branch)
│
└─► B  aplicar migration de identidade
    │   (somente após backup recuperável confirmado + autorização expressa)
    │
    ├─► C  criar organização  [OPCIONAL — só se o dono quiser uma]
    │
    ├─► D  criar registro profissional
    │   └─► E  criar membership usuário ↔ profissional (role owner)
    │       └─► H  validar o primeiro acesso profissional
```

Forma compacta: **A → B → (C opcional) → D → E → H**, com **F → G** independente de B–E após A.

| Etapa | Pré-condições verificáveis | Status |
|---|---|---|
| A. Usuário Auth | Nenhuma (decisão do dono: criar novo ou designar um dos 4 usuários existentes confirmados em ORDEM 10). **Nunca** enviar senha no chat/relatório. | BLOCKED — ação do dono |
| B. Migration de identidade | Backup recuperável confirmado (ver §8) **E** autorização expressa do dono para esta migration específica. Arquivo: `supabase/migrations/20261209000000_identity_foundation.sql` (revisado ORDEM 10/12). | BLOCKED — backup + autorização |
| C. Organização | B aplicada. **Opcional**: `professionals.organization_id` é NULLABLE (`on delete set null`); o SQL de vínculo do primeiro profissional em `docs/FIRST_PROFESSIONAL.md` não usa `organization_id` e é válido sem ela. | NOT_IMPLEMENTED (opcional) |
| D. Profissional | A (UUID do usuário) + B. `professionals.owner_id` referencia `auth.users(id)` (`on delete restrict`); `slug` único; `is_published` default false. | BLOCKED — depende de A + B |
| E. Membership | A + B + D. Inserir em `professional_members` (`professional_id`, `user_id`, role `owner`). Não existe policy de INSERT em `professional_members`: criação só via servidor/service_role. | BLOCKED — depende de A + B + D |
| F. Variável do proprietário | **Somente A**: um usuário Auth existente e seu UUID específico. Não exige migration, profissional, membership ou organização (ver §3). Definir `CEO_CHEFE_OWNER_USER_ID` no ambiente do servidor (Vercel) e redeploy. | BLOCKED — ação do dono (só precisa de A) |
| G. Validar `/ceo` + Laboratório | A + F + ambiente com o código da branch (Preview). | BLOCKED — depende de A + F + deploy |
| H. Primeiro acesso profissional | B + D + E (+ C opcional) + ambiente com o código da branch. Login real nunca validado até hoje (ORDEM 10: BLOCKED_WITH_EVIDENCE). | BLOCKED — depende de B + D + E |

---

## 3. Usuário Auth, proprietário, profissional e membership — PROVEN (definições)

São **quatro coisas diferentes**. Confundi-las é o erro que esta seção existe para impedir.

| Conceito | O que é | Onde vive | Quem cria |
|---|---|---|---|
| **Usuário Auth** | Identidade de login no Supabase Auth (`auth.users`). Tem UUID, e-mail, senha. | `auth.users` (remoto, 4 usuários confirmados em ORDEM 10) | Dono, no Dashboard (ou convite) |
| **Proprietário da plataforma (PLATFORM_OWNER)** | Papel de governança do CEO CHEFE. É **uma comparação**: `userId === CEO_CHEFE_OWNER_USER_ID`, feita só no servidor (`getCeoAccess` / `resolveCeoAccess`). Não é uma tabela, não é um vínculo. | Variável de ambiente do servidor | Dono, configurando a variável |
| **Profissional (PROFESSIONAL_OWNER)** | Registro de negócio dentro da plataforma: nome comercial, slug, cidade, `is_published`. | Tabela `professionals` (não existe remotamente — migration B não aplicada) | Servidor/service_role, após B |
| **Membership** | Vínculo usuário ↔ profissional com papel (`owner`/`manager`/`staff`). É o que **prova** autorização por profissional. | Tabela `professional_members` (não existe remotamente) | Servidor/service_role, após B + D |

Consequências verificadas no código:

- **O proprietário da plataforma e o primeiro profissional podem ser a mesma pessoa, mas são papéis resolvidos separadamente.** `ceoHasNoProfessionalContext` confirma: acesso ao Laboratório não concede vínculo profissional, e vínculo profissional não concede acesso ao Laboratório.
- **A variável do proprietário exige:** usuário Auth já existente + UUID específico. **Não exige:** vínculo profissional, organização, nem migration aplicada. Pode ser configurada a qualquer momento após A.
- **Sem membership, não há autorização por profissional.** Hoje `getMyAccessContext` retorna `NOT_CONFIGURED` para qualquer usuário autenticado, porque `professional_members` não existe remotamente. Por isso as 10 operações destrutivas foram bloqueadas na ORDEM 14 (§3/§4): sessão Auth válida + sessão PIN válida **não** provam autorização sobre um registro.
- **Nenhum `profile` é exigido** para o primeiro profissional: não há trigger que crie linha em `profiles` automaticamente, e o fluxo de vínculo não depende dela.

---

## 4. Pré-condições para cada etapa — ver §2 (tabela)

Resumo das dependências que **não** podem ser invertidas:

- **F não depende de B.** Configurar o owner antes da migration é válido e é o caminho mais curto para validar o Laboratório (G).
- **D/E/H não existem sem B.** Sem a migration, não há tabelas de identidade; qualquer tentativa de vincular o primeiro profissional antes de B falha por tabela inexistente.
- **G não depende de D/E.** O Laboratório valida com A + F apenas.
- **H exige deploy da branch.** O código de identidade (`ProfessionalAuthGate`, `getMyAccessContext`) vive na branch, não em `main`/Produção.

---

## 5. Operações que continuam bloqueadas — PROVEN (bloqueio aplicado)

Bloqueadas na aplicação (server functions lançam `FEATURE_DISABLED` como primeira ação; o caminho destrutivo foi removido do arquivo). **O bloqueio é só no caminho da aplicação: escritas diretas via PostgREST com a chave anônima continuam possíveis enquanto o RLS estiver aberto (V-03).** Reativação exige: migration B aplicada → `professional_id` nas tabelas + backfill → membership resolvida no servidor → `authorizeOperation` com `professionalId` validado → checagem de propriedade na exclusão (`.eq("professional_id", professionalId)`) com distinção explícita inexistente vs não autorizado → testes adversariais A/B no ambiente com a migration aplicada.

| Operação | Arquivo | Motivo |
|---|---|---|
| `removeQueueEntry`, `cancelAgendaEntry`, `rejectPendingRequest`, `deleteReviewEntry` | `src/lib/operational-delete.functions.ts` | Exclusão por `id` sem prova de propriedade; Auth + PIN não provam autorização por profissional (ORDEM 14 §3) |
| `acceptPendingRequest` | `src/lib/pending-accept.functions.ts` | Aceite fazia insert + delete diretos, sem autorização no servidor e sem atomicidade (ORDEM 14 §4) |
| `completeAndNextRequest` | `src/lib/operational-delete.functions.ts` | Delete da fila + update de estado por escrita direta anônima (ORDEM 14 §4) |
| `deletePortfolioEntry`, `deleteStoryEntry`, `deleteHighlightEntry`, `deleteHighlightMediaEntry` | `src/lib/operational-delete.functions.ts` | Storage remove + delete de tabela por escrita direta anônima (ORDEM 14 §4). Na reativação, a server fn deve apagar o arquivo (service_role) e a linha na mesma operação |
| `saveReviewRequest`, `saveHighlightRequest` | `src/lib/panel-operations.functions.ts` | Escritas privilegiadas sem chamador na aplicação e sem autorização por profissional (ORDEM 15 §4) |
| `configAssistantChat`, `translateDailyInstruction`, `broadcastPush` | bloqueadas na ORDEM 13 §4 | Sem chamadores na aplicação; autorização incompleta (PIN); `configAssistantChat` expunha `runSQL`/`listTables` (removidos na ORDEM 11; função bloqueada na ORDEM 13) |

**Operações mantidas ativas com classificação explícita (não são proteção por profissional):**

- **Check-ins públicos** (`addQueueEntry`, `requestFitIn`, `bookAgendaEntry`): ativos por desenho. Zod **strict** + rate limit + dedup + futuro + horário no **fuso oficial** (ORDEM 16 §3: coluna candidata `timezone`, padrão documentado, perfil ausente = agenda indisponível). **ORDEM 16 (§4):** `idempotencyKey` + replay + RPC transacional candidato `chefe_queue_enqueue` + índices únicos parciais (candidata 20261213000001, prova PGlite, **não aplicada** — até lá, checagem prévia sem garantia transacional). Resíduos: destino singleton (sem `professional_id`), sem checagem de publicado. Ver `docs/CHECKIN_AUDIT.md`.
- **Escritas não destrutivas do painel** (`setStatus`, `setPessoasNoSalao`, `inc/decPresencial`, `startCut`, `addTenMinutes`, `reorderQueue`, `confirmAgenda`, `markAgendaNotified`, `updateProfile`, `createHighlight`, uploads de mídia, `push-client` subscribe): **migradas na ORDEM 15 §4/§7** para server functions com **dupla sessão** (JWT + PIN), Zod estrito, alvo fixo no servidor e contadores computados no servidor. A dupla sessão é estritamente mais forte que a escrita direta anônima anterior — mas **não** é autorização por profissional. A migração para server functions com membership é pré-condição da operação multi-profissional.

---

## 6. Dependências da migration de identidade — IMPLEMENTED_NOT_VERIFIED

Arquivo: `supabase/migrations/20261209000000_identity_foundation.sql` — **preparada, não aplicada**.

- Cria `profiles` (id referencia `auth.users(id)`, `on delete cascade`), `organizations` (standalone), `professionals` (`owner_id` referencia `auth.users(id)`, `on delete restrict`; `organization_id` NULLABLE, `on delete set null`; `slug` único; `is_published` default false), `professional_members` (PK `(professional_id, user_id)`, role `owner|manager|staff`).
- Índice `idx_professional_members_user_id`.
- Helpers `SECURITY DEFINER` `is_professional_member` / `is_professional_manager` com `search_path = ''` (apertado na ORDEM 12; PGlite 9/9).
- RLS nas 4 tabelas, 7 policies. Sem policy de INSERT em `professional_members` (criação só servidor/service_role).
- View pública `professionals_public` (`security_invoker=false`; colunas `id, display_name, slug, city, is_published, created_at`; `where is_published = true`; SELECT concedido a anon; **anon sem grant na tabela `professionals`**).
- Verificação local: PGlite 9/9 (inclui correção da recursão infinita de RLS encontrada na ORDEM 10 e o split de policies que impedia manager de apagar o profissional).
- **Dependências externas (não verificadas):** backup recuperável confirmado; autorização expressa do dono; aplicação no Supabase real (PGlite não prova execução real); regeneração de `src/integrations/supabase/types.ts` após aplicar; procedimento de rollback no rodapé da migration + `docs/IDENTITY_MIGRATION.md` (reverter policies + 4 tabelas em ordem inversa, somente com backup + ordem expressa).
- **Atenção:** a migration Elite de fundação (`20260903000000_chefe_elite_foundation.sql`) tem o mesmo defeito de recursão de RLS no padrão de policy de membership e **não** foi corrigida (arquivo histórico, não editado).

---

## 7. Dependências da migration RLS — IMPLEMENTED_NOT_VERIFIED

Arquivo candidato: `supabase/migrations/20261211000001_rls_closure_candidate.sql` + rollback `...rollback.sql` — **preparados, não aplicados**. Ver `docs/RLS_CLOSURE_PLAN.md`.

- **Ordem de aplicação:** identidade (B) **antes** de RLS. O fechamento referencia a view `professionals_public` e o helper `is_professional_member`; sem B, as policies não compilam/resolvem.
- **Backfill:** `professional_id` NULLABLE + índice nas 12 tabelas `chefe_*`; backfill só se houver **exatamente um** profissional. Com 0 ou 2+ profissionais, linhas legadas ficam NULL e invisíveis exceto via service_role. Ponto afiado: linhas singleton (`chefe_state`, `chefe_status_salao`, `chefe_profile`) com `professional_id` NULL ficam invisíveis até para membros — a sequência deve garantir atribuição (backfill de profissional único ou atribuição manual) **antes ou junto** da aplicação quando houver 2+ profissionais.
- **Dependência de código:** `subscribePush` é pública registrada (ORDEM 16 §5) e o cliente **nunca envia** `professional_id` (schema strict rejeita). As colunas de associação estão na candidata 20261213000002; a derivação **no servidor** a partir do contexto validado é pré-condição da candidata RLS (a policy pública de INSERT exige `professional_id is not null` + profissional publicado).
- **Uploads/mídia:** fluxo de URL assinada desde a ORDEM 15 §7, com **paths legados**. **ORDEM 16 (§2):** categorias classificadas (todas vitrine pública hoje); o banco guarda **caminho**, não URL assinada de 5 anos; leitura via `resolveMediaUrls` (pasta pública, TTL 1 h). A assinatura é emitida com service_role e contorna Storage RLS por desenho; migração de paths para `<professional_id>/...` + checagem de publicado na resolução são parte da implantação (passo 6).
- **Storage:** policies usam `storage.foldername(name)` (função do Supabase Storage, schema-qualificada). EXECUTE para anon/authenticated, estado do RLS em `storage.objects` e comportamento de `security_invoker` na versão real exigem verificação em ambiente Supabase Preview — PGlite usa stubs.
- **Views:** `chefe_profile_public` e `chefe_agenda_public` com `security_invoker = false` — requer PostgreSQL 15+ (Supabase está em PG15+; registrar como requisito).
- **Rollback — PARCIAL por desenho (ORDEM 14 §6):**
  - Restauração **exata** (provada por comparação semântica, 48/48 policies, campo a campo — nome, tabela, comando, roles, USING, WITH CHECK — e grants): as 48 policies legadas + os grants (incluindo a correção da ORDEM 14: o rollback restaura os grants de anon em `chefe_profile` e `chefe_agenda`, que a candidata revoga além de TRUNCATE/TRIGGER/REFERENCES).
  - **Não restaurado:** `chefe_admin_exec_sql` (removido pela candidata; recriar a partir do histórico se algum dia for preciso); colunas/índices `professional_id` permanecem (inofensivos sob policies abertas); backfill não é desfeito.
  - Teste PGlite de rollback semântico: aplica policies legadas → snapshot de `pg_policies` + grants → aplica candidata → aplica rollback → compara snapshots (igualdade exata). Ver `src/lib/rls-closure-candidate.test.ts`.
- **Pré-condições de aplicação:** backup recuperável confirmado; B aplicada; exatamente-um-profissional ou atribuição manual definida; `push-client.ts` enviando `professional_id`; autorização expressa do dono para esta migration específica.

---

## 8. Procedimento de backup e recuperação — BLOCKED

Status: **RECOVERY_NOT_CONFIRMED** (ORDEM 10, mantido em ORDEM 13/14).

- Nenhuma evidência de backup/PITR/restore/retenção no repositório, na API do Lovable (`get_database_status`, `get_project`, `get_workspace`) ou nas consultas SQL via Lovable (SQL não prova backup recuperável).
- O plano Lovable free (workspace "Davi's Lovable") não estabelece o plano do banco Supabase nem o estado de backup/PITR.
- **Procedimento exigido ao dono** (definições em `docs/BACKUP_AUDIT.md`): no Dashboard do Supabase, confirmar backup/PITR habilitado, retenção e **restauração testada** (um backup que nunca foi restaurado não é prova). Reportar: `RECOVERY_CONFIRMED` (backup + restore testado com data), `RECOVERY_PARTIAL` ou `RECOVERY_NOT_CONFIRMED`.
- **Nenhuma migration (identidade, RPC de reset, fechamento RLS) pode ser aplicada antes de `RECOVERY_CONFIRMED`.** Esta é a dependência que trava B, o RPC e o RLS.

---

## 9. Plano de aplicação e rollback

### Ordem de aplicação (quando autorizada, passo a passo)

1. **Backup** — confirmar `RECOVERY_CONFIRMED` (§8). Sem ele, nada abaixo acontece.
2. **A** — criar/designar o usuário Auth do primeiro profissional (Dashboard; nunca enviar senha).
3. **F** — configurar `CEO_CHEFE_OWNER_USER_ID` no servidor + redeploy (pode ser antes ou depois de B; independente).
4. **B** — aplicar a migration de identidade (autorização expressa específica). Regenerar `types.ts`.
5. **D + E** — criar o profissional (sem `organization_id`, salvo decisão do dono por C) + membership `owner`.
6. **G** — validar `/ceo` + Laboratório em Preview (A + F).
7. **H** — validar o primeiro acesso profissional (login real + `getMyAccessContext` retornando membership).
8. **Reativar as 12 operações bloqueadas** (§5) com membership + checagem de propriedade + testes A/B no ambiente com B aplicada.
9. **RPC de reset** — aplicar `20261211000000_demo_reset_rpc_candidate.sql` (autorização expressa específica). Validar atomicidade no Supabase real (o caminho sequencial continua sendo fallback não atômico).
10. **RLS** — aplicar `20261211000001_rls_closure_candidate.sql` (autorização expressa específica), após `push-client.ts` enviar `professional_id` e a atribuição de `professional_id` das linhas legadas estar definida.
11. **Remoção do RPC administrativo** — autorizar separadamente a remoção de `chefe_admin_exec_sql` (já preparada no final da candidata RLS).

Cada migration roda como uma transação no Supabase: falha reverte a migration inteira. Fora de transação, os arquivos são re-executáveis como um todo (`if not exists`, `create or replace`, loop de drop de policies antes da recriação, `drop function if exists`).

### Rollback

| Artefato | Rollback | Classificação |
|---|---|---|
| Migration de identidade | SQL de reversão no rodapé da migration + `docs/IDENTITY_MIGRATION.md` (policies + 4 tabelas em ordem inversa; só com backup + ordem expressa) | IMPLEMENTED_NOT_VERIFIED (nunca executado) |
| RPC de reset | `DROP FUNCTION public.chefe_demo_reset();` | IMPLEMENTED_NOT_VERIFIED |
| Candidata RLS | `20261211000001_rls_closure_candidate.rollback.sql` — restauração exata de policies + grants (48/48, provado por teste PGlite) | **PARCIAL por desenho** — RPC não restaurado; colunas/índices `professional_id` permanecem; backfill não desfeito (§7) |
| Código (branch) | Nenhum deploy foi feito a partir da branch; o rollback de código é não publicar / não promover. `main`/Produção intocadas. | PROVEN (nada a reverter) |

---

## 10. Testes locais e testes que ainda dependem de Supabase real

### Locais — PROVEN (ORDEM 14)

- **234/234 testes** (37 arquivos), typecheck limpo, build OK, lint **1293 problemas** vs base ORDEM 13 **1307** (zero erros novos; −14, por reescrita de trechos ao formato prettier).
- Bundle público: **0 ocorrências** de `CEO_CHEFE_OWNER_USER_ID`, `SUPABASE_SERVICE_ROLE_KEY` e `SERVICE_ROLE`.
- Cobertura ORDEM 14: regressão das 4 exclusões + 6 bloqueios adicionais (10 operações), isolamento A/B em camada de decisão, ausência de membership, chamadas diretas, check-ins (sem sobrescrita de ID), duplicidade/concorrência (documentadas, não resolvidas), rollback semântico (PGlite), grants/policies, dependências de migrations, falhas de reset (classificação `PGRST202`).

### Locais — PROVEN (ORDEM 15)

- **315/315 testes** (40 arquivos), typecheck limpo, build OK, lint **1212 problemas** vs base ORDEM 14 **1293** (zero erros novos; −81, por reescrita de trechos ao formato prettier — os arquivos editados ficaram abaixo da base: painel 213 vs 275, store 62 vs 67, AgendaAdmin 24 vs 35, push-client 3 vs 12).
- Bundle público: **0 ocorrências** de `CEO_CHEFE_OWNER_USER_ID`, `SUPABASE_SERVICE_ROLE_KEY` e `SERVICE_ROLE`.
- Cobertura ORDEM 15: operações do painel via server functions com dupla sessão (11 + uploads + push), 2 escritas sem chamador bloqueadas (`saveReview`, `saveHighlight`), dedup/futuro/horário de funcionamento nos check-ins, correção do sucesso falso do ChefeAI, matriz de autorização executável (PLATFORM_OWNER ≠ PROFESSIONAL_OWNER ≠ manager/staff/cliente/visitante/simulação), simulação do Lab sem escrita. Resíduos mantidos: corrida de posição, idempotência por checagem prévia (sem chave/constraint), destino singleton, dupla sessão sem prova por profissional.

### Dependem de Supabase real — BLOCKED (ambiente Preview ou autorização futura)

- Aplicação da migration de identidade + regeneração de `types.ts`.
- `getMyAccessContext` retornando membership real (hoje `NOT_CONFIGURED` por tabela inexistente).
- Login real end-to-end (ORDEM 10: BLOCKED_WITH_EVIDENCE — 4 usuários, nenhuma credencial autorizada).
- Aplicação do RPC `chefe_demo_reset` + prova de atomicidade no banco real.
- Aplicação da candidata RLS + rollback no banco real; comportamento PostgREST das views/policies; `storage.foldername` EXECUTE; RLS em `storage.objects`; `security_invoker` na versão real.
- Reativação das 12 operações bloqueadas com testes A/B **no ambiente com a migration aplicada**.
- Validação do Laboratório (`/ceo`) com owner configurado.
- Realtime com dois clientes simultâneos; sincronização painel ↔ vitrine (8 testes de aceitação da ORDEM 06, ainda pendentes).

PGlite é teste local. **Não é prova de execução real no Supabase.**

---

## 11. Critérios objetivos para liberar Preview

Preview = deploy da branch `feature/ceo-chefe-command-center` em ambiente de homologação (nunca `main`/Produção). Todos os itens abaixo são verificáveis por evidência, não por declaração.

| # | Critério | Status |
|---|---|---|
| P1 | Suíte local verde (testes + typecheck + build + lint sem erros novos) | PROVEN (ORDEM 14: 234/234) |
| P2 | Bundle público sem nome de variável do proprietário nem segredo | PROVEN (0 ocorrências) |
| P3 | Backup recuperável confirmado | BLOCKED (§8) |
| P4 | Owner configurado no servidor (A + F) | BLOCKED (ação do dono) |
| P5 | Migration de identidade aplicada em Preview + `types.ts` regenerado | BLOCKED (depende de P3 + autorização) |
| P6 | Primeiro profissional + membership criados em Preview | BLOCKED (depende de P5) |
| P7 | Login real do primeiro profissional validado em Preview | BLOCKED (depende de P6) |
| P8 | 12 operações bloqueadas reativadas com testes A/B em Preview | BLOCKED (depende de P6) |
| P9 | RPC de reset aplicado e atomicidade provada em Preview | BLOCKED (depende de P3 + autorização) |
| P10 | RLS candidata aplicada em Preview (após associação push derivada no servidor) | BLOCKED (depende de P5 + P3 + autorização) |

**Preview não é liberado enquanto P3–P10 estiverem BLOCKED.** O que pode ser feito hoje sem eles: revisar código, rodar testes locais e preparar — nada disso é Preview.

---

## 12. Critérios objetivos para liberar produção

Produção = `main` / ambiente publicado atual (`5518d5a`). **Nenhum critério abaixo foi atingido.**

| # | Critério | Status |
|---|---|---|
| R1 | Todos os critérios de Preview (P1–P10) cumpridos em Preview, com evidência | BLOCKED |
| R2 | Rollback da candidata RLS executado com sucesso em Preview (prova de reversão real, não só PGlite) | BLOCKED |
| R3 | Decisão expressa do dono sobre merge/promoção da branch para `main` | NOT_IMPLEMENTED (decisão pendente) |
| R4 | Rotação de segredos expostos (`.env` commitado — V-05) decidida e executada | BLOCKED (decisão pendente desde ORDEM 02) |
| R5 | Remoção remota de `chefe_admin_exec_sql` autorizada e executada | BLOCKED |
| R6 | Rate limiting distribuído ou aceitação documentada do limite por processo | NOT_IMPLEMENTED (documentado em `docs/RATE_LIMIT_AUDIT.md`; sem infra distribuída no projeto) |
| R7 | Sincronização painel ↔ vitrine validada com os 8 testes de aceitação da ORDEM 06 | NOT_IMPLEMENTED |
| R8 | Monitoramento/observabilidade mínimos definidos para produção | NOT_IMPLEMENTED |

---

## 13. Ações que exigem autorização expressa do proprietário

Nenhuma das ações abaixo pode ser feita por iniciativa do agente, nem coberta pela autorização ampla "mão na massa" (que não revoga as travas específicas).

1. **Push** para `feature/ceo-chefe-command-center` — cartão de aprovação com a lista exata de arquivos e a branch (trava permanente).
2. **Aplicar a migration de identidade** no Supabase remoto (B).
3. **Aplicar o RPC de reset** (`chefe_demo_reset`) no Supabase remoto.
4. **Aplicar a candidata RLS** no Supabase remoto.
5. **Remover `chefe_admin_exec_sql`** remotamente.
6. **Qualquer alteração em `main`, merge ou deploy em produção.**
7. **Qualquer alteração em tabelas, policies, grants, funções ou dados remotos** fora das migrations autorizadas acima.
8. **Alterar variáveis/secrets da Vercel** (inclui `CEO_CHEFE_OWNER_USER_ID` — o agente documenta; o dono configura).
9. **Criar ou selecionar contas reais** (usuários Auth, profissionais, organizações, memberships).
10. **Vincular o primeiro profissional.**
11. **Executar notificações reais** (o `broadcastPush` segue bloqueado; nenhuma notificação real foi disparada).
12. **Qualquer alteração no projeto CHEFE CORE** (outro chat, outra frente — nunca misturar).
13. **Reescrever histórico Git** (o `.env` commitado — V-05 — segue sem decisão; reescrita afetaria a sincronização com o Lovable).
14. **Desconectar/reconectar Vercel** (desconectar derrubaria também o acesso ao CHEFE CORE).
