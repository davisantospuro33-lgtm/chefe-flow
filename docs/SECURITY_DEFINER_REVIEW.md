# Revisão SECURITY DEFINER — ORDEM 11 (§11.5)

## Funções novas da migração de identidade (preparada, não aplicada)

| Função | Dono | `security definer` | `search_path` | Parâmetros |
|---|---|---|---|---|
| `is_professional_member(p_professional_id uuid)` | postgres (padrão da migração) | sim | `public` (fixo, `set search_path = public`) | 1× uuid, sem texto livre |
| `is_professional_manager(p_professional_id uuid)` | postgres (padrão da migração) | sim | `public` (fixo) | 1× uuid, sem texto livre |

**Verificação local (PGlite, `src/lib/migration-identity.test.ts`):**
- `prosecdef = true` e `proconfig` contém `search_path=public` nas duas.
- Referências qualificadas: as funções leem `public.professional_members`
  e `auth.uid()`; não há interpolação de SQL nem parâmetro de texto.
- Chamadores: SOMENTE as policies RLS das 4 tabelas de identidade
  (`members_self_or_manager`, `professionals_member_read`,
  `professionals_member_update`, `organizations_member_read`).
- Vazamento possível: as funções respondem só "é membro / é manager" para
  o usuário corrente; não retornam linhas, ids de terceiros ou contagens.

**Risco residual:** `SECURITY DEFINER` executa como o dono da função. Se o
dono for um superusuário e a função tiver falha de injeção, o impacto é
total. Aqui o risco é mínimo (parâmetro uuid tipado, sem SQL dinâmico),
mas a migração deve ser aplicada com o dono `postgres` padrão do Supabase
e sem conceder `EXECUTE` a `anon` diretamente (as policies chamam a função
no contexto da policy, não o cliente).

## Função remota perigosa (fora desta ordem)

| Função | Estado |
|---|---|
| `chefe_admin_exec_sql` (remoto, `SECURITY DEFINER`) | **Existe no banco remoto** (ORDEM 06). Executa SQL arbitrário. O módulo `config-ai` não a chama mais (ORDEM 11, §11.1 — FEATURE_DISABLED), mas a função continua chamável por quem tiver a chave de serviço. **Remoção depende de ordem remota com backup confirmado.** |

## View pública (§11.6)

`public.professionals_public` (migração preparada, não aplicada):
- `security_invoker = false` — a view roda com os privilégios do dono,
  não do chamador; é o que permite o anon ler só as colunas públicas.
- Colunas: `id, display_name, slug, city, is_published, created_at` —
  sem `owner_id`, sem contato, sem dados privados.
- Verificação local (PGlite): `pg_class.reloptions` contém
  `security_invoker=false`; anon sem grant na tabela `professionals`
  (teste 3 da migração) e a view só retorna publicados (teste 2).
