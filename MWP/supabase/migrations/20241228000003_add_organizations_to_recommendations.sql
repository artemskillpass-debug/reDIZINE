-- Миграция: добавление возможности назначать рекомендации конкретным организациям
-- Если организация не указана - рекомендация видна всем

-- Создаем промежуточную таблицу для связи рекомендаций с организациями
CREATE TABLE IF NOT EXISTS recommendation_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id UUID NOT NULL REFERENCES category_recommendations(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(recommendation_id, organization_id)
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_recommendation_organizations_recommendation_id ON recommendation_organizations(recommendation_id);
CREATE INDEX IF NOT EXISTS idx_recommendation_organizations_organization_id ON recommendation_organizations(organization_id);

-- Включаем RLS
ALTER TABLE recommendation_organizations ENABLE ROW LEVEL SECURITY;

-- Политика: Super admins могут управлять всеми связями
CREATE POLICY "Super admins can manage recommendation organizations"
  ON recommendation_organizations
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Политика: Org admins могут просматривать связи для своих рекомендаций
CREATE POLICY "Org admins can view recommendation organizations"
  ON recommendation_organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('org_admin', 'super_admin')
    )
  );

-- Обновляем политику для org_admin, чтобы учитывать назначение организаций
DROP POLICY IF EXISTS "Org admins can view active category recommendations" ON category_recommendations;

CREATE POLICY "Org admins can view active category recommendations"
  ON category_recommendations
  FOR SELECT
  USING (
    status = 'active' AND
    (valid_from IS NULL OR valid_from <= NOW()) AND
    (valid_to IS NULL OR valid_to >= NOW()) AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('org_admin', 'super_admin')
    ) AND
    (
      -- Рекомендация для всех (нет связей с организациями)
      NOT EXISTS (
        SELECT 1 FROM recommendation_organizations
        WHERE recommendation_organizations.recommendation_id = category_recommendations.id
      )
      OR
      -- Рекомендация для конкретной организации пользователя
      EXISTS (
        SELECT 1 FROM recommendation_organizations ro
        INNER JOIN profiles p ON p.organization_id = ro.organization_id
        WHERE ro.recommendation_id = category_recommendations.id
        AND p.id = auth.uid()
      )
    )
  );




























