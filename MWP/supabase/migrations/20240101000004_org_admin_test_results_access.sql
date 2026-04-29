-- Политика: org_admin может видеть результаты тестов своих сотрудников
CREATE POLICY "Org admins can view employees test results"
  ON test_results
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p1
      JOIN profiles p2 ON p1.organization_id = p2.organization_id
      WHERE p1.id = auth.uid()
      AND p1.role = 'org_admin'
      AND p2.id = test_results.user_id
      AND p2.role = 'employee'
    )
  );

