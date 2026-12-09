# Autenticação e identidade profissional — ORDEM 09

Fundação de autenticação e identidade multi-profissional. Branch:
`feature/chefe-flow-identity-auth`, base `feature/chefe-flow-foundation`
(`9b30bfe4`).

## Arquitetura encontrada (reutilizada, não duplicada)

- **Supabase Auth** (`src/integrations/supabase/client.ts`): sessão em
  localStorage, auto-refresh. Login/cadastro de cliente já existia em
  `ClientAuthGate.tsx` (não usado pela produção).
- **`requireSupabaseAuth`** (`auth-middleware.ts`): valida o JWT no servidor
  via `getClaims` e injeta `userId` + cliente com escopo do usuário.
  **Estava sem nenhum uso no código** — a ORDEM 09 passou a usá-lo.
- **`attachSupabaseAuth`** (`auth-attacher.ts`): anexa o Bearer a cada
  serverFn — já registrado globalmente em `src/start.ts`.
- **PIN legado** (`PinLock.tsx`, `chefe-auth.server.ts`,
  `chefe-auth.functions.ts`): PIN literal no cliente e no servidor,
  desbloqueio local, sessão HMAC só-expiração (30 dias, sem revogação).
  **Não removido** — mantido como caminho de transição explícito (ver abaixo).

## Arquitetura implementada

```
navegador ── Supabase Auth (signInWithPassword) ── sessão (localStorage)
   │  serverFn (Bearer anexado pelo attacher)
   ▼
requireSupabaseAuth ── getClaims valida o JWT ── userId + cliente do usuário
   ▼
getMyAccessContext / switchProfessional
   ▼
SupabaseMembershipProvider ── professional_members (RLS do usuário)
   ▼
resolveAccessContext ── AccessContext (member / no-membership / inconsistent)
   ▼
ProfessionalAuthGate ── painel / telas de estado
```

- `src/lib/identity.ts`: `UserIdentity`, `ProfessionalIdentity`,
  `OrganizationIdentity`, `ProfessionalMembership`, `AccessContext`, papéis
  (owner/manager/staff) e permissões (menor privilégio).
- `src/lib/membership.ts`: `MembershipProvider` (memória + Supabase). Tabela
  ausente → `MembershipNotConfiguredError` explícito, nunca lista vazia.
- `src/lib/authorization.ts`: decisões de rota/operação/organização +
  verificação de carga pública (nenhum campo privado na resposta pública).
- `src/lib/auth.server.ts`: `resolveAccessContextForUser` (server-only).
- `src/lib/identity.functions.ts`: `getMyAccessContext` + `switchProfessional`
  (middleware `requireSupabaseAuth`). O `professionalId` pedido é validado
  contra os vínculos — nunca confiado.
- `src/components/flow/ProfessionalAuthGate.tsx`: estados loading, membro,
  sem-sessão, sem-vínculo, infra-pendente, erro + caminho legado (PIN).
- `src/routes/login.tsx`: sign-in profissional + "esqueci a senha"
  (e-mail de redefinição). Sem cadastro público.
- `src/routes/painel.tsx`: casco usa o novo gate. `painel/index.tsx`
  (legado) mantém o `PinLock`.

## Estados do gate (o que cada usuário vê)

| Estado | Tela |
|---|---|
| Sessão válida + vínculo | Painel (contexto fornecido aos filhos) |
| Sem sessão | Escolha: entrar com conta / acesso legado (PIN) |
| Sessão válida, sem vínculo | "Sua conta não tem vínculo" + sair / PIN legado |
| Tabela de vínculos ausente | "Infraestrutura ainda não instalada" + PIN legado |
| Sessão inválida/expirada | Igual a sem sessão (middleware rejeita o JWT) |

## O que NÃO está feito (bloqueios com evidência)

1. **Login real não verificado end-to-end.** Criar usuários reais estava
   fora do escopo da ordem, e não existe usuário profissional no projeto.
   O fluxo existe (sign-in real + gate real + server fn real), mas a prova
   ao vivo depende de um usuário criado pelo dono/administrador.
2. **Isolamento multi-tenant NÃO provado no banco real.** A tabela
   `professional_members` não existe no remoto (confirmado na ORDEM 06);
   o isolamento está implementado e testado na camada de aplicação (8
   testes negativos), mas a prova de banco depende da migração.
3. **Migração preparada, não aplicada** (`supabase/migrations/
   20261209000000_identity_foundation.sql` + `docs/IDENTITY_MIGRATION.md`).
   Pré-requisitos: backup recuperável + decisão do dono.
4. **Tela de definição de nova senha** (link de recuperação) não
   implementada — só o envio do e-mail.
5. **PIN legado ainda existe** como caminho de transição. Remoção prevista
   para a ordem de aposentadoria do PIN, após migração + primeiro vínculo.
6. **Escritas legadas do painel** (fila/agenda via cliente anônimo)
   continuam sujeitas às findings V-01–V-08 até a migração de dados.

## Verificação

```bash
bun run test       # 71 testes (33 da ORDEM 08 + 38 da ORDEM 09)
bun run typecheck  # limpo
bun run build      # OK
bun run lint       # ver docs/ORDEM08_RECONCILIATION.md (comparativo base × branch)
```

## Próxima dependência (catálogo real de serviços)

Aplicar a migração de identidade (backup + decisão do dono) → criar e
vincular o primeiro profissional → regenerar `types.ts` → trocar a
interface estrutural do provider pelo tipo gerado → aí o catálogo
(`services`, por `professional_id`) pode ser implementado com isolamento
real.
