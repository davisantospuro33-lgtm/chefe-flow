-- Rollback da candidata de timezone (ORDEM 16 §3).
-- Remove as colunas criadas. O código tolera a ausência (padrão
-- documentado em src/lib/salon-timezone.ts), então o rollback não
-- quebra a validação — só devolve a fonte ao padrão.
-- NÃO executar sem a mesma autorização da aplicação.

alter table public.chefe_profile
  drop column if exists timezone;

do $$
begin
  if to_regclass('public.professionals') is not null then
    execute 'alter table public.professionals drop column if exists timezone';
  end if;
end
$$;
