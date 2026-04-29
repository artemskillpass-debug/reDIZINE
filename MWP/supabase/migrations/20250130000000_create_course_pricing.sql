-- Создание таблицы для цен основных курсов
CREATE TABLE IF NOT EXISTS course_pricing (
  course_index INTEGER PRIMARY KEY CHECK (course_index >= 0 AND course_index < 12),
  price INTEGER NOT NULL CHECK (price >= 0),
  payment_type TEXT NOT NULL CHECK (payment_type IN ('company', 'employee')),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Создание таблицы для цен категорий промышленной безопасности
CREATE TABLE IF NOT EXISTS industrial_safety_pricing (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  general_price INTEGER NOT NULL DEFAULT 50000 CHECK (general_price >= 0),
  electro_1_price INTEGER NOT NULL DEFAULT 50000 CHECK (electro_1_price >= 0),
  electro_2_price INTEGER NOT NULL DEFAULT 50000 CHECK (electro_2_price >= 0),
  electro_3_price INTEGER NOT NULL DEFAULT 50000 CHECK (electro_3_price >= 0),
  electro_4_price INTEGER NOT NULL DEFAULT 50000 CHECK (electro_4_price >= 0),
  electro_5_price INTEGER NOT NULL DEFAULT 50000 CHECK (electro_5_price >= 0),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Инициализация данных по умолчанию для основных курсов
INSERT INTO course_pricing (course_index, price, payment_type)
VALUES
  (0, 150000, 'company'),  -- Антикор
  (1, 150000, 'company'),  -- Антитеррор
  (2, 30000, 'employee'),  -- БиОТ
  (3, 150000, 'company'),  -- Буллинг
  (4, 150000, 'company'),  -- ГО
  (5, 150000, 'company'),  -- Инклюзивность
  (6, 150000, 'company'),  -- Кибербезопасность
  (7, 150000, 'company'),  -- Парамедика
  (8, 30000, 'employee'),  -- ПТМ
  (9, 50000, 'employee'),  -- Промышленная безопасность
  (10, 30000, 'employee'), -- СЭЗ
  (11, 150000, 'company')  -- Согласительная комиссия
ON CONFLICT (course_index) DO NOTHING;

-- Инициализация данных по умолчанию для промышленной безопасности
INSERT INTO industrial_safety_pricing (id, general_price, electro_1_price, electro_2_price, electro_3_price, electro_4_price, electro_5_price)
VALUES (1, 50000, 50000, 50000, 50000, 50000, 50000)
ON CONFLICT (id) DO NOTHING;

-- Включение RLS
ALTER TABLE course_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE industrial_safety_pricing ENABLE ROW LEVEL SECURITY;

-- Политика: только super_admin может читать и изменять цены
CREATE POLICY "Super admins can manage course pricing"
  ON course_pricing
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can manage industrial safety pricing"
  ON industrial_safety_pricing
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR EXISTS (
      SELECT 1 FROM rbac_user_roles
      WHERE rbac_user_roles.user_id = auth.uid()
      AND rbac_user_roles.role = 'super_admin'
    )
  );

-- Политика: все могут читать цены (для отображения на лендинге)
CREATE POLICY "Anyone can read course pricing"
  ON course_pricing
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can read industrial safety pricing"
  ON industrial_safety_pricing
  FOR SELECT
  TO public
  USING (true);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_course_pricing_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_industrial_safety_pricing_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для автоматического обновления updated_at
CREATE TRIGGER course_pricing_updated_at
  BEFORE UPDATE ON course_pricing
  FOR EACH ROW
  EXECUTE FUNCTION update_course_pricing_updated_at();

CREATE TRIGGER industrial_safety_pricing_updated_at
  BEFORE UPDATE ON industrial_safety_pricing
  FOR EACH ROW
  EXECUTE FUNCTION update_industrial_safety_pricing_updated_at();













