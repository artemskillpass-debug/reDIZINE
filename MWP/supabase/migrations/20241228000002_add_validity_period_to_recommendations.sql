-- Миграция: добавление полей для периода действия рекомендаций
-- Позволяет задавать дату начала и окончания действия рекомендации

-- Добавляем поля для периода действия
ALTER TABLE category_recommendations
  ADD COLUMN IF NOT EXISTS valid_from TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS valid_to TIMESTAMPTZ NULL;

-- Создаем индекс для фильтрации по периоду действия
CREATE INDEX IF NOT EXISTS idx_category_recommendations_valid_from ON category_recommendations(valid_from);
CREATE INDEX IF NOT EXISTS idx_category_recommendations_valid_to ON category_recommendations(valid_to);

-- Комментарии к полям
COMMENT ON COLUMN category_recommendations.valid_from IS 'Дата начала действия рекомендации. NULL означает, что рекомендация действует с момента создания.';
COMMENT ON COLUMN category_recommendations.valid_to IS 'Дата окончания действия рекомендации. NULL означает, что рекомендация действует бессрочно.';

-- Обновляем политику для org_admin, чтобы учитывать период действия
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
    )
  );




























