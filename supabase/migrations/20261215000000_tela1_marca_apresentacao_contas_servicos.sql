-- Tela 1: marca, logo, apresentação/legenda, contas vinculadas e lista de serviços
ALTER TABLE public.chefe_profile
  ADD COLUMN IF NOT EXISTS brand_name text,
  ADD COLUMN IF NOT EXISTS brand_logo_url text,
  ADD COLUMN IF NOT EXISTS apresentacao text,
  ADD COLUMN IF NOT EXISTS contas_vinculadas jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS servicos_lista jsonb NOT NULL DEFAULT '[]'::jsonb;
