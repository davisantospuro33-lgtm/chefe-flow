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

## Políticas de acesso previstas

- `profiles_self`: usuário só vê/gerencia o próprio perfil.
- `professionals_public_read`: vitrine lê só publicados.
- `professionals_member_manage`: gestão só dono ou membro owner/manager.
- `members_self_or_manager`: vínculos visíveis ao próprio usuário e a
  owner/manager do profissional. **Sem policy de INSERT**: vínculos são
  criados pelo servidor após convite aprovado.
- `organizations_member_read`: leitura só para membros da organização.
- Grants mínimos: anônimo só `select` em `professionals` (via policy).

## Testes necessários antes da aplicação

1. Aplicar em banco de staging (ou projeto Supabase de teste) e rodar a
   migração duas vezes (idempotência — `if not exists`).
2. Verificar as 4 tabelas + RLS on + 5 policies via metadados.
3. Teste negativo: usuário anônimo não lê `professional_members`;
   autenticado sem vínculo não lê vínculos alheios; membro staff não
   gerencia `professionals`.
4. Teste positivo: owner cria/lê o próprio profissional; vitrine pública
   lê só `is_published = true`.
5. Rollback em staging e confirmação de que as tabelas `chefe_*` seguem
   intactas.
6. Regenerar `types.ts` e trocar a interface estrutural do provider pelo
   tipo gerado; rodar `bun run test && bun run typecheck && bun run build`.
