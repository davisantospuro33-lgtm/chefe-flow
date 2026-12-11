# Auditoria do RPC `chefe_admin_exec_sql` (ORDEM 13 §8)

Verificação por leitura de código e grep em `src/`, em 2026-12-11.
**O RPC nunca foi chamado durante esta auditoria** (nem localmente,
nem no remoto).

## Usos no código

| Pergunta | Resposta |
|---|---|
| Algum caminho público alcança a função indiretamente? | **Não.** Nenhuma server function, rota ou componente chama `rpc("chefe_admin_exec_sql")`. A única chamada `.rpc(` do código é o RPC candidato `chefe_demo_reset` (ORDEM 13 §3), via cast — e ele só existe quando a migration candidata for aplicada. |
| Alguma server function a utiliza? | **Não.** |
| Existe dependência administrativa legítima? | **Não.** Nenhuma funcionalidade atual depende dela. O único uso histórico era o `runSQL` do assistente de configuração, removido na ORDEM 11 e com a função inteira bloqueada na ORDEM 13 (§4). |
| Há código que permite fornecer SQL arbitrário? | **Não mais.** O `runSQL`/`listTables` foi removido; as tools restantes são tipadas e não aceitam SQL. |
| A função é necessária para alguma funcionalidade atual? | **Não.** |

## Ocorrências do nome no código

- `src/integrations/supabase/types.ts:441` — definição gerada do tipo (o tipo existe porque a função existe no banco; não é uma chamada).
- `src/lib/config-ai.functions.ts:6` — comentário de documentação (remoção do `runSQL`).
- Nenhuma outra ocorrência em `src/`.

## Chave de serviço

- Lida de `process.env` em `src/integrations/supabase/client.server.ts` (servidor apenas).
- `supabaseAdmin` é importado **somente** por arquivos de servidor (`.server.ts`, `.functions.ts` e a rota `quick-reply.ts`). Nas funções bloqueadas (`config-ai`, `push`), o nome aparece só em comentários.
- **Nome da variável ausente do bundle cliente**: `grep` em `.output/public/` retorna zero ocorrências de `SUPABASE_SERVICE_ROLE_KEY` / `SERVICE_ROLE`.
- O valor da chave nunca esteve no repositório nem em relatórios (V-05 trata do `.env` commitado, que continha só variáveis públicas).

## Decisão

**Preparar a remoção.** O `DROP FUNCTION public.chefe_admin_exec_sql();`
está incluído na migration candidata de fechamento de RLS
(`supabase/migrations/20261211000001_rls_closure_candidate.sql`, §7),
com rollback documentado. A remoção remota NÃO foi executada nesta
ordem: exige backup confirmado + autorização expressa (a função pode
ser usada por processos fora do repositório — Lovable, scripts do dono
— que não são visíveis neste código).

## Verificação remota (ORDEM 12, reconfirmada)

- `EXECUTE` concedido só a `postgres` e `service_role`.
- `anon`/`authenticated` não executam via PostgREST.
- Risco residual: qualquer código com a chave de serviço executa SQL arbitrário.
