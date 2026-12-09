-- ==========================================================================
-- MIGRAÇÃO PREPARADA — NÃO APLICAR.
-- ORDEM 09 — CHEFE FLOW: fundação de identidade multi-profissional.
--
-- Status: PREPARED_NOT_APPLIED. Este arquivo NÃO foi executado no banco
-- remoto e NÃO deve ser aplicado sem a ordem de implantação, que exige:
--   1. Backup recuperável confirmado (RECOVERY_NOT_CONFIRMED até aqui).
--   2. Decisão do dono sobre o modelo de auth profissional.
--   3. Testes da seção "Testes necessários" de docs/IDENTITY_MIGRATION.md.
--
-- Objetivo: criar as tabelas de identidade (profiles, organizations,
-- professionals, professional_members) com RLS restritivo, para que o
-- servidor possa resolver vínculos a partir da sessão validada — nunca a
-- partir de identificadores enviados pelo navegador.
--
-- Base: reusa o desenho da fundação Elite
-- (20260903000000_chefe_elite_foundation.sql, nunca aplicada no remoto) e
-- adiciona `organizations` + `professionals.organization_id` (extensão
-- aditiva, para "profissional vinculado a estabelecimento" e "mais de um
-- profissional no mesmo estabelecimento").
--
-- Revisão ORDEM 10 (2026-12-09, sem aplicar): políticas de `professionals`
-- separadas por operação (manager não apaga; só o dono cria/apaga);
-- leitura pública movida para a view `professionals_public`
-- (security_invoker=false, sem `owner_id`); índice por `user_id` em
-- `professional_members`. Verificado por teste local com PGlite
-- (`src/lib/migration-identity.test.ts`).
--
-- Somente aditiva: não altera, remove ou renomeia nenhuma tabela chefe_*,
-- não toca em policies/grants existentes, não apaga dados.
-- ==========================================================================

-- Nota: `gen_random_uuid()` é função nativa do Postgres 13+ — não exige a
-- extensão pgcrypto (removida daqui para a migração rodar também em
-- Postgres mínimo; no Supabase a extensão existe, mas não é necessária).

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  display_name text not null,
  slug text not null unique,
  city text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.professional_members (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now(),
  primary key (professional_id, user_id)
);

-- Índice para a consulta do provedor (por usuário): a PK é
-- (professional_id, user_id), então a busca por user_id precisa dele.
create index if not exists idx_professional_members_user_id
  on public.professional_members(user_id);

-- ---------------------------------------------------------------------------
-- Funções auxiliares SECURITY DEFINER (evitam recursão infinita de RLS)
-- ---------------------------------------------------------------------------
-- As policies abaixo precisam consultar `professional_members` a partir de
-- outras tabelas (e da própria tabela, no caso de manager). Uma policy que
-- consulta a própria tabela entra em recursão infinita — erro real
-- detectado pelo teste local com PGlite (ORDEM 10). A solução padrão do
-- Supabase é centralizar a checagem em funções SECURITY DEFINER, que
-- executam com o dono da função e ignoram o RLS (sem recursão). As funções
-- só respondem "o usuário atual é membro/manager deste profissional?" —
-- nenhuma outra informação vaza por elas.

create or replace function public.is_professional_member(p_professional_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.professional_members m
    where m.professional_id = p_professional_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_professional_manager(p_professional_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.professional_members m
    where m.professional_id = p_professional_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'manager')
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS (habilitado em todas; nenhuma policy permissiva USING (true))
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_members enable row level security;

-- profiles: cada usuário só vê/gerencia o próprio perfil.
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- organizations: leitura só para membros de profissionais da organização.
drop policy if exists organizations_member_read on public.organizations;
create policy organizations_member_read on public.organizations for select to authenticated
  using (exists (
    select 1 from public.professionals p
    where p.organization_id = organizations.id
      and public.is_professional_member(p.id)
  ));

-- professionals: leitura pública SOMENTE pela view `professionals_public`
-- (abaixo), que expõe só colunas públicas e só publicados. A tabela nunca é
-- lida diretamente por anônimo — `owner_id` não vaza na vitrine.
-- Gestão separada por operação (ORDEM 10): manager NÃO pode apagar o
-- profissional; só o dono cria e apaga.
drop policy if exists professionals_member_read on public.professionals;
create policy professionals_member_read on public.professionals for select to authenticated
  using (
    owner_id = (select auth.uid())
    or public.is_professional_member(id)
  );

drop policy if exists professionals_member_insert on public.professionals;
create policy professionals_member_insert on public.professionals for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists professionals_member_update on public.professionals;
create policy professionals_member_update on public.professionals for update to authenticated
  using (
    owner_id = (select auth.uid())
    or public.is_professional_manager(id)
  )
  with check (
    owner_id = (select auth.uid())
    or public.is_professional_manager(id)
  );

drop policy if exists professionals_owner_delete on public.professionals;
create policy professionals_owner_delete on public.professionals for delete to authenticated
  using (owner_id = (select auth.uid()));

-- View pública: só colunas públicas, só publicados. security_invoker=false
-- para que a leitura pela view não dependa de policy na tabela (a view é o
-- único caminho público; a tabela não tem grant para anon).
create or replace view public.professionals_public with (security_invoker = false) as
  select id, display_name, slug, city, is_published, created_at
  from public.professionals
  where is_published = true;

-- professional_members: cada usuário vê os próprios vínculos; owner/manager
-- vêem os vínculos do profissional que gerenciam. Sem policy de INSERT
-- pública: vínculos são criados pelo servidor (service-role) após convite
-- aprovado — nunca por escrita anônima/autenticada direta.
drop policy if exists members_self_or_manager on public.professional_members;
create policy members_self_or_manager on public.professional_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_professional_manager(professional_id)
  );

-- ---------------------------------------------------------------------------
-- Grants: mínimo necessário. Anônimo só lê a view pública. Nenhum acesso
-- anônimo a profiles, organizations, professionals (tabela) ou members.
-- ---------------------------------------------------------------------------

revoke all on public.profiles from anon;
revoke all on public.organizations from anon;
revoke all on public.professional_members from anon;
revoke all on public.professionals from anon;
grant select on public.professionals_public to anon, authenticated;

grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.organizations to authenticated;
grant select, insert, update, delete on public.professionals to authenticated;
grant select on public.professional_members to authenticated;

-- ==========================================================================
-- ROLLBACK (executar somente com backup confirmado e ordem expressa).
-- Ordem reversa; destrói as tabelas de identidade e suas policies.
-- NÃO apaga dados chefe_* (não tocados por esta migração).
--
-- drop policy if exists members_self_or_manager on public.professional_members;
-- drop view if exists public.professionals_public;
-- drop policy if exists professionals_owner_delete on public.professionals;
-- drop policy if exists professionals_member_update on public.professionals;
-- drop policy if exists professionals_member_insert on public.professionals;
-- drop policy if exists professionals_member_read on public.professionals;
-- drop policy if exists organizations_member_read on public.organizations;
-- drop policy if exists profiles_self on public.profiles;
-- drop index if exists public.idx_professional_members_user_id;
-- drop function if exists public.is_professional_manager(uuid);
-- drop function if exists public.is_professional_member(uuid);
-- drop table if exists public.professional_members;
-- drop table if exists public.professionals;
-- drop table if exists public.organizations;
-- drop table if exists public.profiles;
-- ==========================================================================
