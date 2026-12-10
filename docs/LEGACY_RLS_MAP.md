# Mapa de operações anônimas nas tabelas legadas — ORDEM 11 (§11.4)

**Veredito: a migração de identidade NÃO protege as 12 tabelas `chefe_*`.**
Todas continuam com RLS `USING (true)` no remoto (ORDEM 06, CONFIRMED_OPEN)
e o painel legado escreve nelas com o **cliente anônimo** (`src/lib/chefe-store.ts`),
sem sessão profissional e sem server function.

## Operações anônimas por tabela (código, 2026-12-10)

| Tabela | Leituras | Escritas anônimas |
|---|---|---|
| `chefe_state` | sim | 5× update (status, minutos extras, presença) |
| `chefe_queue` | sim | insert, update, 3× delete (inclui o `resetDemo`) |
| `chefe_agenda` | sim | 2× update, delete |
| `chefe_pendentes` | sim | 2× delete |
| `chefe_profile` | sim | upsert |
| `chefe_portfolio` | sim | insert, delete |
| `chefe_stories` | sim | insert, delete |
| `chefe_highlights` | sim | insert, delete |
| `chefe_highlight_media` | sim | insert, delete |
| `chefe_reviews` | sim | insert, delete |
| `chefe_status_salao` | sim | upsert (via `resetDemo`) |
| `chefe_push_subscriptions` | — | (assinaturas de push; verificar chamadores antes de fechar) |

Contagem por `grep` em `src/lib/chefe-store.ts` (2026-12-10). Além do
store, as server functions sob PIN escrevem via `supabaseAdmin`
(`configAssistantChat`: `chefe_profile`, `chefe_reviews`).

## Dependências que impedem fechar o RLS agora

1. **O painel legado depende das escritas anônimas.** Fechar as policies
   sem migrar as escritas para server functions autenticadas quebra o
   painel em produção.
2. **Os registros legados não têm dono.** Não existe `professional_id` em
   nenhuma tabela `chefe_*` (ORDEM 06: zero colunas). Não há como atribuir
   os dados antigos a um profissional sem decisão do responsável.
3. **A vitrine lê as mesmas tabelas anonimamente.** Fechar a leitura
   quebra a vitrine pública.

## Sequência correta (ordens futuras)

1. Backup recuperável confirmado.
2. Aplicar a migração de identidade.
3. Vincular o primeiro profissional e migrar os dados legados (com decisão
   do responsável sobre o que pertence a ele).
4. Migrar as escritas do store para server functions autenticadas, uma
   tabela por vez, com testes.
5. Fechar as policies por grupo de tabelas, começando pelas de escrita
   destrutiva (`chefe_queue`, `chefe_state`).
6. Apertar os GRANTs (remover `TRUNCATE`/`TRIGGER`/`REFERENCES` do anon).

## O que NÃO afirmar

Não existe isolamento entre profissionais nas tabelas `chefe_*` — nem no
código, nem no banco. A prova de isolamento da ORDEM 10 (PGlite) cobre
SOMENTE as 4 tabelas novas de identidade, que ainda não existem no remoto.
