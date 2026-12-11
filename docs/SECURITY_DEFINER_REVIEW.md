# Revisão SECURITY DEFINER — ORDEM 11 (§11.5), atualizada na ORDEM 12 (§7)

## Funções novas da migração de identidade (preparada, não aplicada)

| Função | Dono | `security definer` | `search_path` | Parâmetros |
|---|---|---|---|---|
| `is_professional_member(p_professional_id uuid)` | postgres (padrão da migração) | sim | `''` (vazio, restrito — ORDEM 12) | 1× uuid, sem texto livre |
| `is_professional_manager(p_professional_id uuid)` | postgres (padrão da migração) | sim | `''` (vazio, restrito — ORDEM 12) | 1× uuid, sem texto livre |

**Verificação local (PGlite, `src/lib/migration-identity.test.ts`):**
- `prosecdef = true` e `proconfig` contém `search_path=` (vazio) nas duas — provado pelo teste 9, que também prova que as funções continuam funcionando com o caminho vazio (todas as referências são qualificadas).
- Referências qualificadas: as funções leem `public.professional_members`
  e `auth.uid()`; não há interpolação de SQL nem parâmetro de texto.
- Chamadores: SOMENTE as policies RLS das 4 tabelas de identidade
  (`members_self_or_manager`, `professionals_member_read`,
  `professionals_member_update`, `organizations_member_read`).
- Vazamento possível: as funções respondem só "é membro / é manager" para
  o usuário corrente; não retornam linhas, ids de terceiros ou contagens.

**Por que `search_path = ''` e não `public` (ORDEM 12 §7):** `search_path=public`
não é seguro automaticamente — qualquer objeto criado no schema `public`
poderia ser resolvido no lugar de um objeto esperado. Com o caminho vazio,
só `pg_catalog` é implícito e todas as referências precisam ser qualificadas
(como já são). Verificado no remoto: `anon` e `authenticated` NÃO têm
`CREATE` no schema `public`, então o ataque de sombreamento não seria
explorável por eles hoje — mas o caminho vazio remove a dependência dessa
premissa.

**Risco residual:** `SECURITY DEFINER` executa como o dono da função. Se o
dono for um superusuário e a função tiver falha de injeção, o impacto é
total. Aqui o risco é mínimo (parâmetro uuid tipado, sem SQL dinâmico),
mas a migração deve ser aplicada com o dono `postgres` padrão do Supabase
e sem conceder `EXECUTE` a `anon` diretamente (as policies chamam a função
no contexto da policy, não o cliente).

## Função remota perigosa — evidência remota verificada na ORDEM 12 (§7)

Consultas somente leitura ao Supabase remoto em 2026-12-10
(`pg_proc`, `information_schema.routine_privileges`, `has_schema_privilege`,
`pg_views`, `pg_tables` — nenhuma escrita, nenhum dado pessoal):

| Fato remoto | Resultado |
|---|---|
| `chefe_admin_exec_sql` | existe; dono `postgres`; `SECURITY DEFINER`; `proconfig = ["search_path=public"]` |
| `EXECUTE` sobre ela | concedido SOMENTE a `postgres` e `service_role` — `anon` e `authenticated` NÃO podem chamá-la via PostgREST |
| `CREATE` no schema `public` | `anon` = false; `authenticated` = false — o ataque de sombreamento de objetos via `search_path=public` não é explorável por eles |
| `professionals_public` (view) | NÃO existe remotamente (0) |
| Tabelas de identidade (`professionals`, `professional_members`, `organizations`, `profiles`) | 0 — migração segue não aplicada |

Conclusão: o risco da função remota é **menor do que se temia** (EXECUTE
restrito à chave de serviço), mas **continua real**: qualquer código com a
chave de serviço pode executar SQL arbitrário. O módulo `config-ai` não a
chama mais (ORDEM 11, §11.1 — FEATURE_DISABLED). **Remoção depende de ordem
remota com backup confirmado.**

## View pública (§11.6)

`public.professionals_public` (migração preparada, não aplicada):
- `security_invoker = false` — a view roda com os privilégios do dono,
  não do chamador; é o que permite o anon ler só as colunas públicas.
- Colunas: `id, display_name, slug, city, is_published, created_at` —
  sem `owner_id`, sem contato, sem dados privados.
- Verificação local (PGlite): `pg_class.reloptions` contém
  `security_invoker=false`; anon sem grant na tabela `professionals`
  (teste 3 da migração) e a view só retorna publicados (teste 2).
