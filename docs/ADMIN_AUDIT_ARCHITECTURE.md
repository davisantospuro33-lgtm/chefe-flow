# Auditoria administrativa — arquitetura da trilha de servidor — ORDEM 12 (§8)

## O que existe hoje (não é auditoria oficial)

`src/lib/admin-audit.ts` registra ações do Laboratório em `localStorage`
(teto de 200 entradas, append-only). Limitações comprovadas:

- **Perdido ao trocar de navegador/dispositivo**: vive no navegador local.
- **Manipulável pelo cliente**: `localStorage` é controlado pelo usuário — pode ser apagado ou adulterado.
- **Sem proteção contra adulteração**: nenhuma assinatura, hash encadeado ou imutabilidade.
- **Sem ator verificável**: o `actor` é uma string escrita pelo cliente, não uma identidade validada no servidor.
- **Sem correlação**: não há identificador que ligue a tentativa à execução no servidor.

A ORDEM 12 adicionou o campo `result` (`ok` | `denied` | `attempt`) e o
registro da decisão de acesso do `CeoGate` (`ceo.access`), para distinguir
tentativa, autorização e execução **na interface**. Isso não transforma o
mecanismo em trilha oficial. Nunca registrar senhas, tokens ou segredos.

## Escritor server-side (ORDEM 13 §10) — código pronto, tabela ausente

`src/lib/server-audit.ts` (`recordServerAudit`) escreve na tabela
`admin_audit_log` via `supabaseAdmin`, com ator validado (user id do
middleware), operação, recurso, resultado e correlação — e **nunca
falha a operação que o chama**: se a tabela não existe, devolve
`NOT_CONFIGURED`; se a escrita falhar, `WRITE_FAILED`. O primeiro
chamador é `requestDemoReset` (ação `demo.reset`, detalhe
`atomic:true/false`).

A tabela ainda **não existe** (nenhuma migration aplicada): a trilha
continua NÃO sendo auditoria persistente até a migration candidata
ser aplicada e testada no remoto. Testes em
`src/lib/server-audit.test.ts` (sucesso, tabela ausente, erro de
escrita, ausência de campos de segredo).

## Arquitetura preparada (sem migration aplicada, sem escrita remota)

Futura tabela `admin_audit_log` (nome provisório), criada somente em ordem
com backup confirmado e autorização expressa:

| Campo | Tipo | Descrição |
|---|---|---|
| `id` | uuid PK | identificador da entrada |
| `actor_id` | uuid (auth.users) | quem executou (identidade validada no servidor) |
| `actor_type` | text | `platform_owner` / `professional` / `system` |
| `action` | text | ação executada (ex.: `demo.reset`, `ceo.access`, `professional.switch`) |
| `resource_type` | text | tipo do recurso afetado |
| `resource_id` | uuid/text | recurso afetado |
| `occurred_at` | timestamptz | data e hora (servidor) |
| `result` | text | `ok` / `denied` / `failed` / `attempt` |
| `correlation_id` | uuid | liga tentativa → autorização → execução |
| `context` | jsonb | contexto mínimo necessário (nunca segredos) |
| `prev_hash` / `entry_hash` | text | encadeamento para detecção de adulteração |

Regras:

- **Escrita só pelo servidor**: inserção via server function com identidade validada; nenhuma escrita client-side.
- **Append-only**: sem UPDATE/DELETE para `anon`/`authenticated`; retenção definida por política (ex.: 1 ano, depois arquivamento).
- **Sem dados sensíveis**: nunca senhas, tokens, segredos, dados pessoais de clientes além do mínimo necessário.
- **RLS**: leitura só para `platform_owner`; escrita só via `service_role` (server functions).

## Critério de validação (ordem futura)

1. Backup recuperável confirmado.
2. Migration aplicada em ambiente de teste.
3. Teste negativo: escrita direta com chave anônima falha.
4. Teste positivo: ação do CEO gera entrada com `actor_id` correto e hash encadeado válido.
5. Teste de adulteração: alteração de uma entrada invalida a cadeia.
