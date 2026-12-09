# Reconciliação da ORDEM 08 — evidências

Inconsistências apontadas na ORDEM 09, resolvidas com medição (não com
reescrita do relatório antigo).

## 1. Contagem de arquivos modificados: "7" × 8 caminhos enumerados

**Resolvido.** O número estava certo; a enumeração estava errada.

```
git diff --name-status 5283111..feature/chefe-flow-foundation
→ 37 A (adicionados) + 7 M (modificados) = 44 arquivos
```

Os 7 modificados: `bun.lock`, `package.json`,
`src/components/chefe/ThemeToggle.tsx`, `src/routeTree.gen.ts`,
`src/routes/__root.tsx`, `src/routes/painel.tsx`, `src/styles.css`.

O 8º caminho enumerado no relatório (`src/routes/painel/index.tsx`) é
contado pelo Git como **Adicionado** (A), não Modificado — ele não existia
na `main`. O relatório o listou sob "Modificados" por engano. Correção:
ele pertence aos 37 adicionados.

## 2. Navegação: "11 seções" × "10 implementações"

**Resolvido — imprecisão de redação, sem erro de código.**

- Modelo (`src/lib/flow-navigation.ts`): `PANEL_SECTIONS` tem **11** entradas
  (verificado por contagem).
- Rotas em `src/routes/painel/`: **11** arquivos — `index.tsx` (Visão geral)
  + 10 seções novas.
- O relatório chamou as 10 páginas novas de "10 seções do painel" e o
  modelo de "11 seções". Correto: **11 seções no total, sendo 10 rotas novas
  + a Visão geral**.

## 3. Painel legado: 929 × 300 × 279 linhas

**Resolvido — três medidas diferentes, todas verdadeiras.**

- **929** = total de linhas de `src/routes/painel.tsx` na base `5283111`
  (verificado com `wc -l`).
- **300** = linhas que diferem da saída do Prettier no arquivo da base
  (dívida de formatação pré-existente, não tamanho do arquivo).
- **279** = linhas que diferem da saída do Prettier no arquivo movido
  (`src/routes/painel/index.tsx`) — 21 linhas a menos, porque as edições da
  ORDEM 08 (remoção do gate, correção monocromática) reduziram o diff.
- **276** = erros do ESLint no arquivo movido — **idênticos aos 276 erros do
  arquivo da base** (medido nos dois). A movimentação introduziu **zero**
  erros novos.

## 4. Lint: base × branch (mesma verificação, mesmos arquivos)

**Resolvido — medido com worktree limpo da base.**

| Verificação | Base `5283111` | Branch fundação (`2187007`) |
|---|---|---|
| `eslint .` (repo inteiro) | 1369 problemas (1363 erros, 6 warnings) | 1348 problemas (1342 erros, 6 warnings) |
| `eslint src/routes/painel.tsx` (base) | 276 erros | — (arquivo virou casco) |
| `eslint src/routes/painel/index.tsx` (branch) | — | 276 erros (os mesmos da base) |
| `eslint` nos arquivos novos da ORDEM 08 | — | 0 erros, 0 warnings |

**Conclusão:** a branch tem **21 erros a menos** que a base (formatação
corrigida nos arquivos tocados). Nenhum erro novo foi introduzido pela
ORDEM 08. Os 276 erros restantes são dívida pré-existente do legado,
documentada e não reformatada para não poluir o diff.
