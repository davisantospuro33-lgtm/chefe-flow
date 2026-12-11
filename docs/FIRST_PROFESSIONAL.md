# Primeira identidade real — procedimento do responsável

## Estado atual (verificado em 2026-12-09, ORDEM 10)

- `auth.users` tem **4 usuários**, todos com e-mail confirmado e ao menos um
  login registrado. Nenhum tem padrão de teste no e-mail (contagem por
  metadados — nenhum endereço foi lido nem impresso).
- **Nenhuma conta de teste autorizada foi identificada** e nenhuma credencial
  está disponível para o agente. A prova de login ao vivo está classificada
  como **BLOCKED_WITH_EVIDENCE**.
- A tabela `professional_members` **não existe** no banco remoto: nenhum
  desses 4 usuários tem vínculo profissional hoje.

## Passo 1 — criar (ou designar) o usuário profissional

No painel do Supabase (mesmo acesso do documento de backup):

1. **Authentication → Users → Add user**.
2. E-mail do profissional responsável (sugestão: o e-mail do dono) e senha
   forte; marcar **Auto Confirm User** (ou confirmar pelo link do e-mail).
3. Anotar o **User UID** gerado (não a senha — a senha nunca vai para
   relatório, chat ou código).

Alternativa: designar um dos 4 usuários existentes — nesse caso, confirme
qual e-mail é o do dono e use o UID dele no passo 2.

## Passo 2 — aplicar a migração (ordem futura, NÃO nesta ordem)

Somente após backup recuperável confirmado (ver `docs/BACKUP_AUDIT.md`) e
autorização expressa: aplicar
`supabase/migrations/20261209000000_identity_foundation.sql` e regenerar
`types.ts`.

## Passo 3 — vincular o primeiro profissional

Após a migração, com o UID do passo 1, o responsável (ou o agente, com
autorização e via service-role) executa:

**Estado na ORDEM 11:** a vinculação está preparada em código
(`src/lib/professional-profile.ts`, `buildFirstProfessionalLink` — valida
user id UUID, nome comercial e slug antes de qualquer escrita) e o
Laboratório (`/ceo`) mostra o estado NOT_CONFIGURED até a migração ser
aplicada. A execução continua bloqueada até backup + autorização.

```sql
insert into public.professionals (owner_id, display_name, slug, is_published)
values ('<USER_UID>', 'CEO CHEFE — Davi', 'chefe-flow-davi', true);

insert into public.professional_members (professional_id, user_id, role)
select id, '<USER_UID>', 'owner'
from public.professionals where slug = 'chefe-flow-davi';
```

## Passo 4 — prova de login ao vivo

1. Abrir `https://chefe-flow.vercel.app/login` (após o deploy da branch com
   o gate — hoje o painel de produção ainda é o código antigo).
2. Entrar com o e-mail/senha do passo 1.
3. O painel deve abrir como membro (sem tela de PIN, sem "sem vínculo").
4. Sair pelo botão **Sair** e entrar novamente (prova de recuperação de
   sessão).

## O que o agente NÃO faz sem autorização

Criar usuários, inventar e-mail de teste, pedir senha no chat, imprimir
credencial em relatório, aplicar a migração, tocar no banco remoto.

## Estado do primeiro profissional e do multitenancy — ORDEM 12 (§11)

Verificado em 2026-12-10 (base `99bcbb8`):

- `buildFirstProfessionalLink` continua sendo **só preparação**: valida os
  parâmetros e devolve o objeto de vínculo; não executa nada, não escolhe
  nenhuma conta, não atribui dados antigos. Testes em
  `professional-profile.test.ts` (UUIDs de fixture `aaaaaaaa-...` são
  sintéticos, nunca um usuário real).
- **Nenhum UUID real foi selecionado por suposição.** Nenhuma conta,
  organização ou profissional foi criado nesta ordem.
- A vinculação depende de autorização explícita do dono + migração aplicada
  + usuário Auth criado pelo responsável (passos 1–3 acima).
- **Separação de dados — o que está implementado, preparado e bloqueado:**
  - Implementado: modelo de identidade, autorização pura, testes negativos
    de cross-access (ORDEM 09), server fns com escopo por vínculo.
  - Preparado: migração com RLS restritivo + helpers SECURITY DEFINER
    (provada localmente com PGlite, 9 testes).
  - Bloqueado: migração não aplicada (backup não confirmado + autorização
    pendente); tabelas de identidade = 0 no remoto (verificado em
    2026-12-10); isolamento multi-tenant **não comprovado no banco**.
- Filtros client-side não são segurança: o store singleton lê `chefe_*`
  sem escopo profissional (RLS aberto, V-03). O isolamento real só existe
  após a migração + a migração das escritas para server functions.
