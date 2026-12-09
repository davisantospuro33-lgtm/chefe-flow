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
-- Somente aditiva: não altera, remove ou renomeia nenhuma tabela chefe_*,
-- não toca em policies/grants existentes, não apaga dados.
-- ==========================================================================

create extension if not exists pgcrypto;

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

-- ---------------------------------------------------------------------------
-- RLS (habilitado em todas; nenhuma policy permissiva USING (true))
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_members enable row level security;

-- profiles: cada usuário só vê/gerencia o próprio perfil.
create policy profiles_self on public.profiles for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- organizations: leitura só para membros de profissionais da organização.
create policy organizations_member_read on public.organizations for select to authenticated
  using (exists (
    select 1 from public.professional_members m
    join public.professionals p on p.id = m.professional_id
    where p.organization_id = organizations.id
      and m.user_id = (select auth.uid())
  ));

-- professionals: vitrine pública lê só publicados; gestão só dono ou
-- membro owner/manager.
create policy professionals_public_read on public.professionals for select to anon, authenticated
  using (is_published = true);

create policy professionals_member_manage on public.professionals for all to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.professional_members m
      where m.professional_id = id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'manager')
    )
  )
  with check (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.professional_members m
      where m.professional_id = id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'manager')
    )
  );

-- professional_members: cada usuário vê os próprios vínculos; owner/manager
-- vêem os vínculos do profissional que gerenciam. Sem policy de INSERT
-- pública: vínculos são criados pelo servidor (service-role) após convite
-- aprovado — nunca por escrita anônima/autenticada direta.
create policy members_self_or_manager on public.professional_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.professional_members m
      where m.professional_id = professional_members.professional_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'manager')
    )
  );

-- ---------------------------------------------------------------------------
-- Grants: mínimo necessário. Anônimo só lê profissionais publicados (via
-- policy). Nenhum acesso anônimo a profiles, organizations ou members.
-- ---------------------------------------------------------------------------

revoke all on public.profiles from anon;
revoke all on public.organizations from anon;
revoke all on public.professional_members from anon;
revoke all on public.professionals from anon;
grant select on public.professionals to anon;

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
-- drop policy if exists professionals_member_manage on public.professionals;
-- drop policy if exists professionals_public_read on public.professionals;
-- drop policy if exists organizations_member_read on public.organizations;
-- drop policy if exists profiles_self on public.profiles;
-- drop table if exists public.professional_members;
-- drop table if exists public.professionals;
-- drop table if exists public.organizations;
-- drop table if exists public.profiles;
-- ==========================================================================
