-- Нормативное/обучающее видео для страниц журналов (org-admin).
-- По domain журнала (fire, labor, antiterror) показывается одно видео в блоке «Обучение и нормативная база».

CREATE TABLE IF NOT EXISTS public.journal_help_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL UNIQUE CHECK (domain IN ('fire', 'labor', 'antiterror')),
  title text NOT NULL,
  description text,
  youtube_url text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_help_videos_domain_enabled
  ON public.journal_help_videos(domain) WHERE is_enabled = true;

COMMENT ON TABLE public.journal_help_videos IS 'Обучающие/нормативные видео для страниц журналов org-admin. Один активный ролик на domain (fire/labor/antiterror).';

ALTER TABLE public.journal_help_videos ENABLE ROW LEVEL SECURITY;

-- Чтение: все аутентифицированные (как у course_videos)
CREATE POLICY "Authenticated users can read journal help videos"
  ON public.journal_help_videos
  FOR SELECT
  TO authenticated
  USING (true);

-- Запись: только super_admin (как у course_videos)
CREATE POLICY "Super admins can manage journal help videos"
  ON public.journal_help_videos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

-- Seed: минимум для fire (тестовая ссылка)
INSERT INTO public.journal_help_videos (domain, title, description, youtube_url, is_enabled)
VALUES (
  'fire',
  'Приказ №276: пожарная безопасность',
  'Краткий обзор требований по обучению и инструктажам по пожарной безопасности.',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  true
)
ON CONFLICT (domain) DO NOTHING;
