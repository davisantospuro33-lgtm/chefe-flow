-- ==========================================================================
-- MIGRAÇÃO CANDIDATA — NÃO APLICAR sem ordem de implantação.
-- ORDEM 16 (§3) — fuso horário canônico do estabelecimento.
--
-- Status: PREPARED_NOT_APPLIED. Pré-condições de aplicação:
--   1. Backup recuperável confirmado (RECOVERY_NOT_CONFIRMED até aqui).
--   2. Autorização expressa do dono.
--   3. Confirmar o fuso real do estabelecimento (o padrão abaixo é
--      America/Sao_Paulo — decisão registrada, não presumida em silêncio).
--
-- Problema: não há coluna de timezone. Até a ORDEM 15, a validação de
-- horário de funcionamento usava o offset declarado pelo cliente no ISO
-- — o cliente escolhia o fuso. A ORDEM 16 interpreta o instante no fuso
-- oficial resolvido no servidor (`src/lib/salon-timezone.ts`); esta
-- coluna é a fonte canônica desse fuso.
--
-- Desenho:
-- - `chefe_profile.timezone`: fonte atual (singleton). Default +
--   backfill America/Sao_Paulo, NOT NULL.
-- - `professionals.timezone`: fonte futura por profissional, criada só
--   se a tabela de identidade já existir (guard por to_regclass) — a
--   candidata roda antes ou depois da migration de identidade.
-- - Validação de nome IANA é da aplicação (Intl); o banco guarda o
--   texto e rejeita vazio. Postgres não valida IANA em CHECK simples.
-- ==========================================================================

alter table public.chefe_profile
  add column if not exists timezone text;

update public.chefe_profile
   set timezone = 'America/Sao_Paulo'
 where timezone is null or btrim(timezone) = '';

alter table public.chefe_profile
  alter column timezone set default 'America/Sao_Paulo';

alter table public.chefe_profile
  alter column timezone set not null;

do $$
begin
  if to_regclass('public.professionals') is not null then
    execute 'alter table public.professionals add column if not exists timezone text';
    execute $sql$
      update public.professionals
         set timezone = 'America/Sao_Paulo'
       where timezone is null or btrim(timezone) = ''
    $sql$;
    execute 'alter table public.professionals alter column timezone set default ''America/Sao_Paulo''';
    execute 'alter table public.professionals alter column timezone set not null';
  end if;
end
$$;
