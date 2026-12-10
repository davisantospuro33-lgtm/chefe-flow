# Fundação CEO CHEFE — ORDEM 08

Primeiro ciclo de implementação real. Branch: `feature/chefe-flow-foundation`,
base `main` `5283111`. Nada foi para `main` ou produção; nenhuma migration,
RLS, variável ou dado foi tocado.

> ORDEM 11 (2026-12-10): o produto passa a se chamar **CEO CHEFE** (antes
> CHEFE FLOW). Ver `docs/CEO_CHEFE_IDENTITY.md` e `docs/CEO_CHEFE_LAB.md`.
> A fundação descrita aqui (tema, navegação, contratos) continua valendo.

## O que foi entregue

### 1. Design system monocromático
- Tokens centralizados em `src/styles.css` (`:root` escuro monocromático,
  `.light` claro monocromático, `.dark` normalizado para chroma 0).
  Exceção documentada: `chart-*` são cores de série de dados, não identidade.
- `src/lib/theme.ts`: preferência `light | dark | system`, persistência em
  localStorage (chave `theme`, compatível com o toggle legado) e script
  anti-flash (`THEME_INIT_SCRIPT`, aplicado no `<head>` em `__root.tsx`).
- `src/components/theme/ThemeProvider.tsx` + `useTheme.ts` + `ThemeToggle.tsx`:
  o botão cicla sistema → claro → escuro → sistema, com ícones monocromáticos.
- `src/components/chefe/ThemeToggle.tsx` virou re-export (compatibilidade).

### 2. Navegação das duas experiências
- `src/lib/flow-navigation.ts`: 11 seções do painel + 3 do cliente, cada uma
  com estado honesto (`ready` / `preparing` / `planned`).
- `src/components/flow/PanelLayout.tsx` (sidebar desktop + navegação
  horizontal no celular) e `ClientLayout.tsx` (área pública).
- `/painel` virou casco (PinLock + PanelLayout + Outlet). O painel legado
  segue intacto em `/painel/index.tsx` (Visão geral).
- 10 seções do painel; `agenda`, `fila`, `portfolio`, `avaliacoes` e
  `configuracoes` embutem os componentes existentes; as demais leem o store
  real e declaram o que falta. `/descobrir` e `/acompanhar` com estados
  vazios honestos (nenhum nome inventado).

### 3. Componentes compartilhados (`src/components/flow/`)
Sobre os primitivos `ui/*`: `FlowButton`, `FlowCard`, `FlowField`,
`FlowMenu`, `FlowStates` (loading/empty/error), `ConfirmDialog`, `StatusBadge`,
`SectionShell`.

### 4. Preparação da integração
- `src/lib/flow-contracts.ts`: schemas Zod + tipos (perfil, serviço, fila,
  agenda, solicitação, conteúdo, avaliação), separação
  `PublicProfessional` × `PrivateProfessionalData`, `DataState` e o guarda
  `blockedWrite` (escritas novas retornam `GATE_BLOCKED`, nunca sucesso falso).
- `src/lib/flow-services.ts`: leitura compartilhada sobre o `useChefeStore`.

## Verificação

```bash
bun run test       # 33 testes (tema, navegação, contratos)
bun run typecheck  # tsc --noEmit, limpo
bun run build      # vite build + nitro, OK
bun run lint       # arquivos novos: limpo
```

Débito conhecido: `src/routes/painel/index.tsx` (legado movido) tem 276 erros
de formatação do Prettier que já existiam na `main` — não foram corrigidos
para não poluir o diff; a formatação dele é dívida pré-existente.

## Limitações (o que NÃO está pronto)

- Autenticação profissional continua o PIN (V-01/V-02); o PinLock protege
  todas as sub-rotas do painel, mas o modelo não mudou.
- Catálogo de serviços não existe (um serviço único, singleton).
- Escritas novas bloqueadas pelos gates (backup, RLS, auth — ORDEM 06/07).
- Sem Preview publicado ainda (branch não enviada ao Vercel).
- A vitrine legada `/` continua sendo o app do salão único.

## Próximo bloco

ORDEM 09 — autenticação profissional segura e identidade multi-profissional:
`docs/AUTH_IDENTITY.md` (gate do painel com Supabase Auth, contexto de
acesso validado no servidor, migração de identidade preparada, PIN legado
como transição). Reconciliação da ORDEM 08: `docs/ORDEM08_RECONCILIATION.md`.
