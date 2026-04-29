/**
 * Централизованный read-клиент для GET /functions/v1/* эндпоинтов backend.
 *
 * Источник: backend/cmd/api/main.go (см. backend/internal/transport/http/handler/read.go
 * и catalog.go для точного списка query-параметров и возвращаемых полей).
 *
 * ВАЖНО: ничего не выдумываем — каждая функция строго соответствует одному GET-маршруту.
 * Если бэкенд не принимает какой-то фильтр для ресурса — фронт его и не передаёт.
 *
 * Все ответы имеют форму `{ ok|OK, items|Items }`. Мы нормализуем её через
 * `normalizeList<T>()` и возвращаем уже массив (или объект) без оболочки.
 */

import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'

// ─────────────────────────────────────────────────────────────────────────────
//  ОБЩИЕ ТИПЫ — описывают точно те поля, которые возвращает бэкенд
//  (см. backend/internal/application/dto/read.go).
// ─────────────────────────────────────────────────────────────────────────────

export interface OrganizationListItem {
  id: string
  name: string
  email?: string
  bin?: string
  status?: string
  type?: string
  org_kind?: string
  ownership_form?: string
  industry?: string
  region?: string
  address?: string
  phone?: string
  website?: string
  contact_person?: string
  employee_count?: number
  responsible_person_phone?: string
  responsible_person_email?: string
  accountant_phone?: string
  accountant_email?: string
  tech_specialist_phone?: string
  tech_specialist_email?: string
  manager_phone?: string
  manager_email?: string
  office_phone?: string
  office_email?: string
  created_at?: string
}

export interface UserListItem {
  id: string
  email?: string
  full_name?: string
  role?: string
  organization_id?: string
  position?: string
  department?: string
  is_active: boolean
  created_at?: string
}

export interface AccessRequestListItem {
  id: string
  email?: string
  company_name?: string
  target_company_id?: string
  status?: string
  created_at?: string
  reviewed_at?: string
}

export interface JournalRequestListItem {
  id: string
  org_id?: string
  org_name?: string
  created_by_user_id?: string
  created_by_name?: string
  created_by_position?: string
  status?: string
  created_at?: string
}

export interface CourseListItem {
  id: string
  title?: string
  category?: string
  description?: string
  status?: string
  industry?: string
  lessons_count?: number
  duration_minutes?: number
  responsible_person_id?: string
  created_at?: string
}

export interface TestListItem {
  id: string
  course_id?: string
  section_id?: string
  title?: string
  description?: string
  /** Массив вопросов теста (JSONB из course_tests.questions). */
  questions?: any[]
  passing_score?: number
  order_index?: number
  time_limit_minutes?: number | null
  allow_retake: boolean
}

export interface MarketplaceItemListItem {
  id: string
  title?: string
  description?: string
  company_name?: string
  company_description?: string
  price?: number
  currency?: string
  image_url?: string
  category?: string
  status?: string
  is_published: boolean
  vendor_id?: string
  created_by?: string
  created_at?: string
}

export interface MarketplaceOrderListItem {
  id: string
  product_id?: string
  organization_id?: string
  vendor_org_id?: string
  requested_by?: string
  quantity?: number
  total_price?: number
  message?: string
  status?: string
  buyer_confirmed: boolean
  created_at?: string
  updated_at?: string
}


export interface PendingNotificationItem {
  id: string
  type?: string
  title?: string
  email?: string
  company_name?: string
  message?: string
  created_at?: string
  course_category?: string
  contact_person?: string
}

export interface PendingNotificationCounts {
  access_requests: number
  marketplace_orders: number
  course_purchase_requests: number
}

export interface PendingNotificationsResponse {
  ok?: boolean
  OK?: boolean
  where?: string
  Where?: string
  error?: string
  Error?: string
  items?: PendingNotificationItem[] | null
  Items?: PendingNotificationItem[] | null
  counts?: PendingNotificationCounts
  Counts?: PendingNotificationCounts
  total?: number
  Total?: number
}

export interface BriefingEventListItem {
  id: string
  employee_id?: string
  organization_id?: string
  briefing_type?: string
  scheduled_at?: string
  status?: string
  location?: string
  description?: string
  instructor_fio?: string
  instructor_position?: string
  unplanned_reason?: string
  employee_name_snapshot?: string
}

export interface BriefingJournalEntryListItem {
  id: string
  org_id?: string
  employee_id?: string
  employee_fio?: string
  birth_year?: number | null
  position?: string
  department?: string
  briefing_type?: string
  briefing_date?: string
  instructor_fio?: string
  instructor_position?: string
  status?: string
  journal_domain?: string
  training_kind?: string
  unplanned_reason?: string
  next_due_at?: string
}

// ─────────────────────────────────────────────────────────────────────────────
//  CATALOG — generic JSONB-словарные ресурсы.
//  Бэкенд возвращает их «как есть» (поля == колонки SQL-запроса в catalog.go).
//  Чтобы UI не тонул в `any`, экспортируем точные интерфейсы для каждого ресурса.
// ─────────────────────────────────────────────────────────────────────────────

/** profiles.* (см. listProfilesCatalog) */
export interface ProfileRow {
  id: string
  email: string | null
  full_name: string | null
  role: string | null
  organization_id: string | null
  created_by: string | null
  hire_date: string | null
  responsibility_area: string | null
  birth_year: number | null
  position: string | null
  department: string | null
  external_1c_id: string | null
  sync_source: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** documents.* */
export interface DocumentRow {
  id: string
  user_id: string
  category: string | null
  filename: string | null
  file_url: string | null
  file_path: string | null
  file_size: number | null
  mime_type: string | null
  created_at: string | null
  updated_at: string | null
}

/** assignments.* */
export interface AssignmentRow {
  id: string
  course_id: string
  user_id: string
  status: string | null
  progress: number | null
  created_at: string | null
  updated_at: string | null
  expires_at: string | null
  allow_test_retake: boolean | null
}

/** test_results.* */
export interface TestResultRow {
  id: string
  test_id: string
  course_id: string
  user_id: string
  score: number | null
  correct_answers: number | null
  total_questions: number | null
  answers: unknown
  passed: boolean | null
  completed_at: string | null
  created_at: string | null
  attempt_number: number | null
  time_spent_seconds: number | null
  started_at: string | null
}

/** video_progress.* */
export interface VideoProgressRow {
  id: string
  video_id: string
  course_id: string
  user_id: string
  watched_seconds: number | null
  is_completed: boolean | null
  last_watched_at: string | null
  created_at: string | null
  updated_at: string | null
}

/** training_events.* */
export interface TrainingEventRow {
  id: string
  organization_id: string | null
  course_id: string | null
  title: string | null
  description: string | null
  location: string | null
  start_at: string | null
  end_at: string | null
  created_by: string | null
  created_at: string | null
  updated_at: string | null
  repeat_annually: boolean | null
  event_type: string | null
  status: string | null
}

/** training_event_attendees.* */
export interface TrainingEventAttendeeRow {
  event_id: string
  user_id: string
  status: string | null
  reminder_offset_minutes: number | null
  created_at: string | null
}

/** course_sections.* */
export interface CourseSectionRow {
  id: string
  course_id: string
  title: string | null
  description: string | null
  order_index: number | null
  created_at: string | null
  updated_at: string | null
}

/** course_videos.* */
export interface CourseVideoRow {
  id: string
  course_id: string
  section_id: string | null
  title: string | null
  description: string | null
  video_url: string | null
  duration_seconds: number | null
  order_index: number | null
  created_at: string | null
  updated_at: string | null
}

/** course_section_materials.* */
export interface CourseSectionMaterialRow {
  id: string
  course_id: string
  section_id: string | null
  file_name: string | null
  file_path: string | null
  file_size: number | null
  mime_type: string | null
  created_at: string | null
  updated_at: string | null
}

/** journal_entries.* */
export interface JournalEntryRow {
  id: string
  assignment_id: string
  user_id: string
  course_id: string
  marked_at: string | null
  approval_status: string | null
  approved_at: string | null
  approval_decision_by: string | null
  created_at: string | null
  updated_at: string | null
}

/** check_ups.* */
export interface CheckUpRow {
  id: string
  organization_id: string
  course_id: string
  required: boolean | null
  priority: number | null
  deadline: string | null
  notes: string | null
  created_at: string | null
  updated_at: string | null
  created_by: string | null
}

/** industry_required_categories.* */
export interface IndustryRequiredCategoryRow {
  id: string
  industry: string
  required_category: string
  priority: number | null
  created_at: string | null
  updated_at: string | null
}

/** category_recommendations.* */
export interface CategoryRecommendationRow {
  id: string
  category_id: string
  message: string | null
  created_by: string | null
  status: string | null
  priority: number | null
  created_at: string | null
  updated_at: string | null
  valid_from: string | null
  valid_to: string | null
}

/** recommendation_items.* */
export interface RecommendationItemRow {
  id: string
  recommendation_id: string
  item_id: string
  created_at: string | null
}

/** recommendation_organizations.* */
export interface RecommendationOrganizationRow {
  id: string
  recommendation_id: string
  organization_id: string
  created_at: string | null
}

/** marketplace_categories.* */
export interface MarketplaceCategoryRow {
  id: string
  name: string
  description: string | null
  icon: string | null
  status: string | null
  position: number | null
  created_at: string | null
  updated_at: string | null
}

/** products.* */
export interface ProductRow {
  id: string
  vendor_org_id: string
  title: string | null
  description: string | null
  price: number | null
  is_active: boolean | null
  created_at: string | null
  updated_at: string | null
  status: string | null
  approved_at: string | null
  approved_by: string | null
  rejection_reason: string | null
  type: string | null
  category: string | null
  image_url: string | null
  image_urls: string[] | null
  rating_avg: number | null
  rating_count: number | null
}

/** product_reviews.* */
export interface ProductReviewRow {
  id: string
  product_id: string
  reviewer_id: string
  rating: number | null
  comment: string | null
  created_at: string | null
}

/** certificates.* */
export interface CertificateRow {
  id: string
  employee_id: string
  organization_id: string | null
  employee_name: string | null
  organization_name: string | null
  issued_at: string | null
  pdf_path: string | null
  created_at: string | null
  course_id: string | null
  course_title: string | null
}

/** org_certificates.* */
export interface OrgCertificateRow {
  id: string
  organization_id: string
  organization_name: string | null
  issued_at: string | null
  pdf_path: string | null
  issued_by: string | null
  created_at: string | null
  course_id: string | null
  course_title: string | null
}

/** integration_requests.* */
export interface IntegrationRequestRow {
  id: string
  org_id: string | null
  org_name: string | null
  contact_name: string | null
  contact_phone: string | null
  comment: string | null
  status: string | null
  created_at: string | null
}

/** journal_help_videos.* */
export interface JournalHelpVideoRow {
  id: string
  domain: string
  title: string | null
  description: string | null
  youtube_url: string | null
  is_enabled: boolean | null
  created_at: string | null
}

/** org_admin_organizations.* */
export interface OrgAdminOrganizationRow {
  user_id: string
  organization_id: string
}

/** course_pricing.* */
export interface CoursePricingRow {
  course_index: string | number
  price: number | null
  payment_type: string | null
  updated_at: string | null
}

/** industrial_safety_pricing.* */
export interface IndustrialSafetyPricingRow {
  id: string
  general_price: number | null
  electro_1_price: number | null
  electro_2_price: number | null
  electro_3_price: number | null
  electro_4_price: number | null
  electro_5_price: number | null
  updated_at: string | null
}

/** course_purchase_requests.* */
export interface CoursePurchaseRequestRow {
  id: string
  course_title: string | null
  course_category: string | null
  company_name: string | null
  bin: string | null
  bic: string | null
  employees_count: number | null
  contact_person: string | null
  contact_email: string | null
  contact_phone: string | null
  comment: string | null
  status: string | null
  created_at: string | null
  updated_at: string | null
  legal_address: string | null
  iban: string | null
  bank_name: string | null
  contact_position: string | null
  invoice_data: unknown
  courses_data: unknown
  certificates_draft: unknown
  certificates_issued: unknown
  organization_certificates_draft: unknown
}

// ─────────────────────────────────────────────────────────────────────────────
//  ХЕЛПЕР — обёртка вокруг GET-эндпоинта и нормализации.
// ─────────────────────────────────────────────────────────────────────────────

async function getList<TItem>(
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): Promise<TItem[]> {
  try {
    const raw = await apiClient.getWithParams<BackendListResponse<TItem>>(path, params)
    const norm = normalizeList<TItem>(raw)
    if (!norm.ok) {
      console.warn(`[backendReads] ${path} returned ok=false:`, norm.where, norm.error)
    }
    return norm.items
  } catch (err) {
    console.error(`[backendReads] GET ${path} failed:`, err)
    throw err
  }
}

export interface PaginatedListResponse<TItem> extends BackendListResponse<TItem> {
  total?: number
  Total?: number
  page?: number
  Page?: number
  page_size?: number
  PageSize?: number
  has_next?: boolean
  HasNext?: boolean
}

export async function getPaginatedList<TItem>(
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): Promise<{
  ok: boolean
  items: TItem[]
  total: number
  page: number
  page_size: number
  has_next: boolean
  error?: string
  where?: string
}> {
  const raw = await apiClient.getWithParams<PaginatedListResponse<TItem>>(path, params)
  const norm = normalizeList<TItem>(raw)
  return {
    ok: norm.ok,
    items: norm.items,
    total: Number(raw.total ?? raw.Total ?? 0),
    page: Number(raw.page ?? raw.Page ?? 1),
    page_size: Number(raw.page_size ?? raw.PageSize ?? 25),
    has_next: Boolean(raw.has_next ?? raw.HasNext ?? false),
    error: norm.error,
    where: norm.where,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  ПУБЛИЧНЫЙ API — тонкие функции по ресурсам.
//  Имена параметров и query-ключи строго совпадают с backend (см. handler/read.go,
//  handler/catalog.go).
// ─────────────────────────────────────────────────────────────────────────────

/** GET /functions/v1/organizations  (см. handler.ReadHandler.Organizations) */
export function getOrganizations(params?: {
  type?: string
  status?: string
  search?: string
}): Promise<OrganizationListItem[]> {
  return getList<OrganizationListItem>('/functions/v1/organizations', {
    ...params,
    page: 1,
    page_size: 1000,
  })
}

/** GET /functions/v1/companies  (alias /organizations внутри backend.main) */
export function getCompanies(params?: {
  type?: string
  status?: string
  search?: string
}): Promise<OrganizationListItem[]> {
  return getList<OrganizationListItem>('/functions/v1/companies', {
    ...params,
    page: 1,
    page_size: 1000,
  })
}

/** GET /functions/v1/users */
export function getUsers(params?: {
  organization_id?: string
  role?: string
  search?: string
}): Promise<UserListItem[]> {
  return getList<UserListItem>('/functions/v1/users', {
    ...params,
    page: 1,
    page_size: 1000,
  })
}

export function getUsersPaginated(params?: {
  organization_id?: string
  role?: string
  search?: string
  page?: number
  page_size?: number
}) {
  return getPaginatedList<UserListItem>('/functions/v1/users', params)
}

export function getOrganizationsPaginated(params?: {
  type?: string
  status?: string
  search?: string
  page?: number
  page_size?: number
}) {
  return getPaginatedList<OrganizationListItem>('/functions/v1/organizations', params)
}

/** GET /functions/v1/access-requests  (только super_admin, иначе пусто) */
export function getAccessRequests(params?: {
  status?: string
}): Promise<AccessRequestListItem[]> {
  return getList<AccessRequestListItem>('/functions/v1/access-requests', params)
}

/** GET /functions/v1/journal-requests  (только super_admin) */
export function getJournalRequests(params?: {
  status?: string
}): Promise<JournalRequestListItem[]> {
  return getList<JournalRequestListItem>('/functions/v1/journal-requests', params)
}

/** GET /functions/v1/courses */
export function getCoursesList(params?: {
  status?: string
  search?: string
}): Promise<CourseListItem[]> {
  return getList<CourseListItem>('/functions/v1/courses', params)
}

/** GET /functions/v1/tests */
export function getTestsList(params?: {
  course_id?: string
}): Promise<TestListItem[]> {
  return getList<TestListItem>('/functions/v1/tests', params)
}

/** GET /functions/v1/marketplace-items */
export function getMarketplaceItemsList(params?: {
  status?: string
  category?: string
  is_published?: boolean
}): Promise<MarketplaceItemListItem[]> {
  return getList<MarketplaceItemListItem>('/functions/v1/marketplace-items', params)
}

/** GET /functions/v1/marketplace-orders */
export function getMarketplaceOrdersList(params?: {
  status?: string
  organization_id?: string
  vendor_org_id?: string
}): Promise<MarketplaceOrderListItem[]> {
  return getList<MarketplaceOrderListItem>('/functions/v1/marketplace-orders', {
    ...params,
    page: 1,
    page_size: 1000,
  })
}

export function getMarketplaceOrdersPaginated(params?: {
  status?: string
  organization_id?: string
  vendor_org_id?: string
  page?: number
  page_size?: number
}) {
  return getPaginatedList<MarketplaceOrderListItem>('/functions/v1/marketplace-orders', params)
}


/** GET /functions/v1/pending-notifications */
export async function getPendingNotifications(params?: {
  status?: string
  limit?: number
}): Promise<{
  ok: boolean
  items: PendingNotificationItem[]
  counts: PendingNotificationCounts
  total: number
  error?: string
  where?: string
}> {
  const raw = await apiClient.getWithParams<PendingNotificationsResponse>(
    '/functions/v1/pending-notifications',
    params,
  )
  return {
    ok: raw.ok ?? raw.OK ?? false,
    items: (raw.items ?? raw.Items ?? []) as PendingNotificationItem[],
    counts:
      (raw.counts ?? raw.Counts ?? {
        access_requests: 0,
        marketplace_orders: 0,
        course_purchase_requests: 0,
      }) as PendingNotificationCounts,
    total: Number(raw.total ?? raw.Total ?? 0),
    error: raw.error ?? raw.Error,
    where: raw.where ?? raw.Where,
  }
}

/** GET /functions/v1/briefing-events */
export function getBriefingEventsList(params?: {
  employee_id?: string
  organization_id?: string
  status?: string
  briefing_type?: string
}): Promise<BriefingEventListItem[]> {
  return getList<BriefingEventListItem>('/functions/v1/briefing-events', params)
}

/** GET /functions/v1/briefing-journal-entries */
export function getBriefingJournalEntriesList(params?: {
  employee_id?: string
  organization_id?: string
  status?: string
  briefing_type?: string
  journal_domain?: string
}): Promise<BriefingJournalEntryListItem[]> {
  return getList<BriefingJournalEntryListItem>(
    '/functions/v1/briefing-journal-entries',
    params,
  )
}

// ── CATALOG-ресурсы (handler.CatalogHandler.Resource) ────────────────────────
//
// Backend принимает один и тот же набор query-параметров, см. catalog.go:
//   id, organization_id, user_id, course_id, section_id, product_id, assignment_id,
//   event_id, recommendation_id, status, role, type, category, domain, search.
//
// Конкретный SET, который реально учитывается в SQL, зависит от ресурса —
// см. функции listXxxCatalog в backend/internal/adapters/postgres/catalog.go.

export interface CatalogParams {
  id?: string
  organization_id?: string
  user_id?: string
  course_id?: string
  section_id?: string
  product_id?: string
  assignment_id?: string
  event_id?: string
  recommendation_id?: string
  status?: string
  role?: string
  type?: string
  category?: string
  domain?: string
  search?: string
  page?: number
  page_size?: number
}

/** GET /functions/v1/profile  (CurrentOnly=true: только сам caller) */
export function getMyProfile(params?: CatalogParams): Promise<ProfileRow[]> {
  return getList<ProfileRow>('/functions/v1/profile', params)
}

/** GET /functions/v1/profiles */
export function getProfiles(params?: CatalogParams): Promise<ProfileRow[]> {
  return getList<ProfileRow>('/functions/v1/profiles', params)
}

/** GET /functions/v1/documents */
export function getDocuments(params?: CatalogParams): Promise<DocumentRow[]> {
  return getList<DocumentRow>('/functions/v1/documents', params)
}

/** GET /functions/v1/assignments */
export function getAssignments(params?: CatalogParams): Promise<AssignmentRow[]> {
  return getList<AssignmentRow>('/functions/v1/assignments', params)
}

/** GET /functions/v1/test-results */
export function getTestResults(params?: CatalogParams): Promise<TestResultRow[]> {
  return getList<TestResultRow>('/functions/v1/test-results', params)
}

/** GET /functions/v1/video-progress */
export function getVideoProgress(params?: CatalogParams): Promise<VideoProgressRow[]> {
  return getList<VideoProgressRow>('/functions/v1/video-progress', params)
}

/** GET /functions/v1/training-events */
export function getTrainingEvents(params?: CatalogParams): Promise<TrainingEventRow[]> {
  return getList<TrainingEventRow>('/functions/v1/training-events', params)
}

/** GET /functions/v1/training-event-attendees */
export function getTrainingEventAttendees(
  params?: CatalogParams,
): Promise<TrainingEventAttendeeRow[]> {
  return getList<TrainingEventAttendeeRow>(
    '/functions/v1/training-event-attendees',
    params,
  )
}

/** GET /functions/v1/course-sections */
export function getCourseSections(params?: CatalogParams): Promise<CourseSectionRow[]> {
  return getList<CourseSectionRow>('/functions/v1/course-sections', params)
}

/** GET /functions/v1/course-videos */
export function getCourseVideos(params?: CatalogParams): Promise<CourseVideoRow[]> {
  return getList<CourseVideoRow>('/functions/v1/course-videos', params)
}

/** GET /functions/v1/course-section-materials */
export function getCourseSectionMaterials(
  params?: CatalogParams,
): Promise<CourseSectionMaterialRow[]> {
  return getList<CourseSectionMaterialRow>(
    '/functions/v1/course-section-materials',
    params,
  )
}

/** GET /functions/v1/journal  (alias к journal-entries в backend.main) */
export function getJournal(params?: CatalogParams): Promise<JournalEntryRow[]> {
  return getList<JournalEntryRow>('/functions/v1/journal', params)
}

/** GET /functions/v1/journal-entries */
export function getJournalEntries(params?: CatalogParams): Promise<JournalEntryRow[]> {
  return getList<JournalEntryRow>('/functions/v1/journal-entries', params)
}

/** GET /functions/v1/check-ups */
export function getCheckUps(params?: CatalogParams): Promise<CheckUpRow[]> {
  return getList<CheckUpRow>('/functions/v1/check-ups', params)
}

/** GET /functions/v1/industry-required-categories */
export function getIndustryRequiredCategories(
  params?: CatalogParams,
): Promise<IndustryRequiredCategoryRow[]> {
  return getList<IndustryRequiredCategoryRow>(
    '/functions/v1/industry-required-categories',
    params,
  )
}

/** GET /functions/v1/category-recommendations */
export function getCategoryRecommendations(
  params?: CatalogParams,
): Promise<CategoryRecommendationRow[]> {
  return getList<CategoryRecommendationRow>(
    '/functions/v1/category-recommendations',
    params,
  )
}

/** GET /functions/v1/recommendation-items */
export function getRecommendationItems(
  params?: CatalogParams,
): Promise<RecommendationItemRow[]> {
  return getList<RecommendationItemRow>('/functions/v1/recommendation-items', params)
}

/** GET /functions/v1/recommendation-organizations */
export function getRecommendationOrganizations(
  params?: CatalogParams,
): Promise<RecommendationOrganizationRow[]> {
  return getList<RecommendationOrganizationRow>(
    '/functions/v1/recommendation-organizations',
    params,
  )
}

/** GET /functions/v1/marketplace-categories */
export function getMarketplaceCategories(
  params?: CatalogParams,
): Promise<MarketplaceCategoryRow[]> {
  return getList<MarketplaceCategoryRow>('/functions/v1/marketplace-categories', params)
}

/** GET /functions/v1/products */
export function getProducts(params?: CatalogParams): Promise<ProductRow[]> {
  return getList<ProductRow>('/functions/v1/products', {
    ...params,
    page: params?.page ?? 1,
    page_size: params?.page_size ?? 1000,
  })
}

export function getProductsPaginated(params?: CatalogParams) {
  return getPaginatedList<ProductRow>('/functions/v1/products', params)
}

/** GET /functions/v1/product-reviews */
export function getProductReviews(params?: CatalogParams): Promise<ProductReviewRow[]> {
  return getList<ProductReviewRow>('/functions/v1/product-reviews', params)
}

/** GET /functions/v1/certificates */
export function getCertificates(params?: CatalogParams): Promise<CertificateRow[]> {
  return getList<CertificateRow>('/functions/v1/certificates', params)
}

/** GET /functions/v1/org-certificates */
export function getOrgCertificates(
  params?: CatalogParams,
): Promise<OrgCertificateRow[]> {
  return getList<OrgCertificateRow>('/functions/v1/org-certificates', params)
}

/** GET /functions/v1/integration-requests */
export function getIntegrationRequests(
  params?: CatalogParams,
): Promise<IntegrationRequestRow[]> {
  return getList<IntegrationRequestRow>('/functions/v1/integration-requests', params)
}

/** GET /functions/v1/journal-help-videos */
export function getJournalHelpVideos(
  params?: CatalogParams,
): Promise<JournalHelpVideoRow[]> {
  return getList<JournalHelpVideoRow>('/functions/v1/journal-help-videos', params)
}

/** GET /functions/v1/org-admin-organizations */
export function getOrgAdminOrganizations(
  params?: CatalogParams,
): Promise<OrgAdminOrganizationRow[]> {
  return getList<OrgAdminOrganizationRow>(
    '/functions/v1/org-admin-organizations',
    params,
  )
}

/** GET /functions/v1/course-pricing */
export function getCoursePricing(params?: CatalogParams): Promise<CoursePricingRow[]> {
  return getList<CoursePricingRow>('/functions/v1/course-pricing', params)
}

/** GET /functions/v1/industrial-safety-pricing */
export function getIndustrialSafetyPricing(
  params?: CatalogParams,
): Promise<IndustrialSafetyPricingRow[]> {
  return getList<IndustrialSafetyPricingRow>(
    '/functions/v1/industrial-safety-pricing',
    params,
  )
}

/** GET /functions/v1/course-purchase-requests  (только super_admin) */
export function getCoursePurchaseRequests(
  params?: CatalogParams,
): Promise<CoursePurchaseRequestRow[]> {
  return getList<CoursePurchaseRequestRow>(
    '/functions/v1/course-purchase-requests',
    params,
  )
}
