-- ============================================================
-- Система объектов (Facilities / Филиалы)
-- ============================================================

-- 1. Таблица объектов организации
CREATE TABLE IF NOT EXISTS facilities (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             text NOT NULL,
  address          text,
  created_at       timestamptz DEFAULT now()
);

-- 2. Привязка org-admin к конкретным объектам
CREATE TABLE IF NOT EXISTS admin_facilities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  UNIQUE(user_id, facility_id)
);

-- 3. Колонка facility_id в ключевых таблицах (nullable — для обратной совместимости)
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

ALTER TABLE briefing_journal_entries
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

ALTER TABLE labor_incident_journal_entries
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

-- extinguisher_categories — корневая таблица журнала огнетушителей
ALTER TABLE extinguisher_categories
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

-- aps_journals — корневая таблица журнала АПС
ALTER TABLE aps_journals
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

-- video_surveillance_journals — журнал видеонаблюдения
ALTER TABLE video_surveillance_journals
  ADD COLUMN IF NOT EXISTS facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL;

-- ============================================================
-- RLS для таблицы facilities
-- ============================================================
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;

-- super_admin — полный доступ
CREATE POLICY "facilities_super_admin_all"
  ON facilities FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
    )
  );

-- org_admin — видит только объекты, к которым привязан через admin_facilities
CREATE POLICY "facilities_org_admin_select"
  ON facilities FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_facilities af
      WHERE af.facility_id = facilities.id
        AND af.user_id = auth.uid()
    )
  );

-- ============================================================
-- RLS для таблицы admin_facilities
-- ============================================================
ALTER TABLE admin_facilities ENABLE ROW LEVEL SECURITY;

-- super_admin — полный доступ
CREATE POLICY "admin_facilities_super_admin_all"
  ON admin_facilities FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
    )
  );

-- org_admin — видит только свои записи
CREATE POLICY "admin_facilities_self_select"
  ON admin_facilities FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- Индексы для производительности
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_facilities_organization_id
  ON facilities(organization_id);

CREATE INDEX IF NOT EXISTS idx_admin_facilities_user_id
  ON admin_facilities(user_id);

CREATE INDEX IF NOT EXISTS idx_admin_facilities_facility_id
  ON admin_facilities(facility_id);

CREATE INDEX IF NOT EXISTS idx_profiles_facility_id
  ON profiles(facility_id);

CREATE INDEX IF NOT EXISTS idx_briefing_journal_facility_id
  ON briefing_journal_entries(facility_id);

CREATE INDEX IF NOT EXISTS idx_labor_incident_facility_id
  ON labor_incident_journal_entries(facility_id);
