# Laboratório CEO CHEFE — ORDEM 11

## O que é

O ambiente privado do criador da plataforma: centro de comando, navegação
e validação integral do CEO CHEFE. Rota **`/ceo`**, protegida no servidor.
Não é um produto separado — é a experiência do proprietário dentro da
mesma aplicação universal.

## Como o acesso funciona

1. O usuário entra com Supabase Auth (`/login`).
2. O gate (`CeoGate`) chama `getCeoAccess` no servidor.
3. O servidor valida a sessão (JWT via `getClaims`) e compara o user id com
   a variável de ambiente **`CEO_CHEFE_OWNER_USER_ID`**.
4. Igual → Laboratório. Diferente → acesso negado. Sem variável →
   **OWNER_NOT_CONFIGURED** (bloqueado, com instruções na tela).

Nenhuma conta é escolhida por suposição. Nome, e-mail, PIN, localStorage,
parâmetro de URL ou role do navegador não provam nada.

## Como configurar o proprietário (responsável)

No projeto Vercel do CEO CHEFE (ou no ambiente do servidor):

```
CEO_CHEFE_OWNER_USER_ID=<user id do proprietário no Supabase Auth>
```

O user id está em Supabase → Authentication → Users → (usuário) → User UID.
Depois de configurar, faça redeploy. Sem essa variável, o Laboratório
continua bloqueado — por desenho.

## O que o Laboratório mostra

- **Estado da plataforma** com fontes reais: autenticação, identidade,
  backup (`RECOVERY_NOT_CONFIRMED`), PIN legado, banco remoto, produção.
  Nada fictício: o que não existe aparece como `NOT_CONFIGURED` ou
  `atenção`.
- **Módulos por experiência** (`src/lib/lab-modules.ts`): CEO, Profissional
  e Cliente, com estado real (pronto / em preparação / planejado / não
  configurado) e link quando podem ser abertos.
- **Primeiro profissional**: estado `NOT_CONFIGURED` até a migração ser
  aplicada e a conta ser vinculada (ver `docs/FIRST_PROFESSIONAL.md`).
- **Alternância de contexto** (CEO / Profissional / Cliente): só muda a
  visualização. A identidade autenticada não muda e cada rota continua
  protegida pelo seu próprio gate.
- **Modo simulação**: marca todas as simulações como tal — nenhuma reserva
  real, nenhuma notificação externa.
- **Histórico de ações administrativas**: registro LOCAL (navegador) das
  ações no Laboratório. Não é auditoria de servidor.

## Separação CEO / profissional

O mesmo usuário pode ser `PLATFORM_OWNER` (governa a plataforma) e
`PROFESSIONAL_OWNER` (governa o próprio negócio), mas os papéis são
resolvidos separadamente: o acesso ao Laboratório não concede vínculo
profissional, e o vínculo profissional não concede acesso ao Laboratório.
