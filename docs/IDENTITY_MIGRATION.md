# Migração de identidade — plano de implantação futura

Migração preparada na ORDEM 09: `supabase/migrations/20261209000000_identity_foundation.sql`.
**Status: PREPARED_NOT_APPLIED. Nada foi executado no banco remoto.**

## Objetivo

Criar `profiles`, `organizations`, `professionals` e `professional_members`
com RLS restritivo, para que o servidor resolva vínculos a partir da sessão
validada (Supabase Auth) — nunca a partir de identificadores do navegador.

## Dependências (todas pendentes)

1. **Backup recuperável confirmado** — RECOVERY_NOT_CONFIRMED até aqui.
   Sem ele, nenhuma migração é aplicada.
2. **Decisão do dono** sobre o modelo de auth profissional e a janela de
   aplicação.
3. **Regeneração dos tipos Supabase** (`types.ts`) após a aplicação, para o
   provider deixar de usar a interface estrutural em
   `src/lib/identity.functions.ts`.
4. **Vínculo inicial**: o primeiro profissional (dono) precisa ser criado e
   vinculado por um operador com service-role, via servidor — nunca por
   escrita direta do cliente.

## Estratégia de rollback

SQL de reversão no rodapé da migração (drop das policies e das 4 tabelas,
ordem reversa). Só executar com backup confirmado e ordem expressa. A
migração é somente aditiva: não toca em nenhuma tabela `chefe_*`, policy ou
grant existente — o rollback não afeta o legado.

## Impacto sobre o legado

- **Nenhum.** As tabelas `chefe_*` continuam como estão; o painel legado
  continua lendo/escrevendo o singleton até a migração de dados (ordem
  futura).
- **Registros legados sem identidade:** o perfil/fila/agenda atuais não têm
  dono. Eles NÃO foram associados a nenhum profissional inventado. A
  estratégia de vinculação futura: após a migração, o dono reivindica o
  singleton por uma server function dedicada (a criar), que cria o
  `professional` + `professional_members(owner)` e migra as referências —
  com backup prévio e janela de manutenção. Até lá, o legado segue pelo
  acesso PIN (provisório) e os novos fluxos leem só vínculos reais.

## Revisão ORDEM 10 (2026-12-09) — 3 vulnerabilidades corrigidas, sem aplicar

Verificação local com PGlite (`src/lib/migration-identity.test.ts`, 8 testes,
todos passando) encontrou e corrigiu:

1. **Recursão infinita de RLS (CRÍTICO).** A policy `members_self_or_manager`
   consultava a própria tabela `professional_members` → erro `infinite
   recursion detected in policy`. O mesmo defeito existe na fundação Elite
   (`20260903000000`, não aplicada). Correção: checagens centralizadas em
   funções `SECURITY DEFINER` (`is_professional_member` /
   `is_professional_manager`, com `search_path = ''` (vazio e restrito,
   ORDEM 12 — antes `public`), usadas por todas
   as policies que consultam vínculos. O teste prova: outsider vê 0 vínculos,
   staff vê só o próprio, dono vê os do profissional.
2. **Manager podia apagar o profissional.** A policy antiga era `for all`
   (inclui DELETE) para owner/manager. Correção: políticas separadas por
   operação — DELETE só do dono; INSERT só do dono; UPDATE dono ou
   owner/manager.
3. **Vitrine expunha `owner_id`.** A policy pública na tabela liberava a linha
   inteira para anônimo. Correção: leitura pública só pela view
   `professionals_public` (`security_invoker=false`, só colunas públicas,
   só publicados); anônimo sem grant na tabela.
4. **Idempotência.** `drop policy if exists` antes de cada `create policy` +
   `create or replace view` — a migração roda 2x sem erro (provado no teste).
5. **pgcrypto removida.** `gen_random_uuid()` é nativa do Postgres 13+.

## Políticas de acesso previstas

- `profiles_self`: usuário só vê/gerencia o próprio perfil.
- `professionals_public` (view, `security_invoker=false`): vitrine pública —
  só colunas públicas (`id`, `display_name`, `slug`, `city`, `is_published`,
  `created_at`), só publicados. Anônimo nunca lê a tabela (sem grant);
  `owner_id` não vaza na vitrine.
- `professionals_member_read`: dono ou qualquer membro lê a linha completa.
- `professionals_member_insert`: só o dono cria (`owner_id = auth.uid()`).
- `professionals_member_update`: dono ou membro owner/manager.
- `professionals_owner_delete`: **só o dono apaga** (manager não apaga o
  profissional — correção da revisão ORDEM 10).
- `members_self_or_manager`: vínculos visíveis ao próprio usuário e a
  owner/manager do profissional. **Sem policy de INSERT**: vínculos são
  criados pelo servidor após convite aprovado.
- `organizations_member_read`: leitura só para membros da organização.
- Grants mínimos: anônimo só `select` na view pública.

## Testes necessários antes da aplicação

**Já executados localmente (PGlite, ORDEM 10):** aplicação 2x (idempotência),
4 tabelas com RLS on, view pública (só publicados, sem `owner_id`), anon
bloqueado nas tabelas, outsider com 0 vínculos, staff com só o próprio vínculo
e sem update/delete, dono com update/delete, ninguém insere vínculo direto,
membro lê organização / outsider não.

**Ainda pendentes, em staging (projeto Supabase de teste):**

1. Aplicar em banco de staging (ou projeto Supabase de teste) e rodar a
   migração duas vezes (idempotência — `if not exists`).
2. Verificar as 4 tabelas + RLS on + 7 policies + 2 funções helper via metadados.
3. Teste negativo: usuário anônimo não lê `professional_members`;
   autenticado sem vínculo não lê vínculos alheios; membro staff não
   gerencia `professionals`.
4. Teste positivo: owner cria/lê o próprio profissional; vitrine pública
   lê só `is_published = true`.
5. Rollback em staging e confirmação de que as tabelas `chefe_*` seguem
   intactas.
6. Regenerar `types.ts` e trocar a interface estrutural do provider pelo
   tipo gerado; rodar `bun run test && bun run typecheck && bun run build`.
