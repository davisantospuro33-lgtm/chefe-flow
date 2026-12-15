CREATE TABLE IF NOT EXISTS public.chefe_story_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id text NOT NULL,
  cliente text,
  tipo text NOT NULL,
  valor text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.chefe_story_interactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public all story interactions" ON public.chefe_story_interactions;
CREATE POLICY "public all story interactions" ON public.chefe_story_interactions FOR ALL USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chefe_story_interactions TO anon, authenticated;
