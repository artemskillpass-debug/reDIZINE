/** Типы для вкладки «Курсы» дашборда организации */

export type CourseForTab = {
  id: string
  title: string
  category?: string | null
  description?: string | null
  responsible_person_id?: string | null
  responsible_person?: {
    full_name?: string | null
    email?: string | null
  } | null
}

export type EmployeeForTab = {
  id: string
  full_name?: string | null
  email?: string | null
}
