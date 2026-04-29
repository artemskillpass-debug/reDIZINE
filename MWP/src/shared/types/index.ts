/**
 * Общие типы, используемые в нескольких модулях.
 * Локальные типы в компонентах можно постепенно мигрировать сюда.
 */

export interface Organization {
  id: string
  name: string
  email: string | null
  bin?: string | null
  status?: string
  type?: 'client' | 'vendor'
  created_at: string
}

/** Связь org-admin с организацией (таблица org_admin_organizations) */
export interface OrgAdminOrganization {
  user_id: string
  organization_id: string
  organization?: Organization
}

export interface ProductReview {
  id: string
  product_id: string
  reviewer_id: string
  rating: 1 | 2 | 3 | 4 | 5
  comment: string | null
  created_at: string
  reviewer?: { email: string; full_name: string | null; org_name?: string | null }
}
