/**
 * ЭТАП C — COURSES / LEARNING
 *
 * Подключено к новым backend GET-эндпоинтам:
 *   GET /functions/v1/courses
 *   GET /functions/v1/course-sections?course_id=
 *   GET /functions/v1/course-videos?course_id=
 *   GET /functions/v1/courses/:id/tests (полные тесты с questions)
 *   GET /functions/v1/tests?course_id= (каталог-мета без вопросов)
 *   GET /functions/v1/assignments?course_id=&user_id=
 *   GET /functions/v1/video-progress?course_id=&user_id=
 *   GET /functions/v1/test-results?course_id=&user_id=
 *   GET /functions/v1/course-section-materials?course_id=
 *   GET /functions/v1/journal-entries?assignment_id=
 *
 * Эндпоинт getCourseById эмулируется через list + filter по id (бэкенд не имеет /courses/:id).
 * Для upsertVideoProgress write-эндпоинта на бэкенде ещё нет — оставляем no-op c warning.
 */

import { apiClient, normalizeList, type BackendListResponse } from '@/lib/apiClient'
import {
  getCoursesList,
  getCourseSections as readCourseSections,
  getCourseVideos as readCourseVideos,
  getAssignments,
  getVideoProgress as readVideoProgress,
  getTestResults as readTestResults,
  getCourseSectionMaterials,
  getJournalEntries,
} from './backendReads'

// ── Types ────────────────────────────────────────────────────────────

export type Course = {
  id: string
  title: string
  category: string | null
  description: string | null
  status: 'published' | 'draft'
  created_at: string
  responsible_person_id?: string | null
  responsible_person?: {
    id: string
    full_name: string | null
    email: string | null
    responsibility_area: string | null
  } | null
}

export type CourseSection = {
  id: string
  course_id: string
  title: string
  description: string | null
  order_index: number
}

export type CourseVideo = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  video_url: string
  duration_seconds: number | null
  order_index: number
}

export type CourseTest = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  questions: unknown[]
  passing_score: number | null
  time_limit_minutes: number | null
  allow_retake: boolean
  order_index: number
}

export type Assignment = {
  id: string
  course_id: string
  user_id: string
  expires_at: string | null
  allow_test_retake?: boolean
}

export type VideoProgress = {
  video_id: string
  course_id: string
  user_id: string
  watched_seconds: number
  is_completed: boolean
  last_watched_at?: string
}

export type TestResult = {
  id: string
  test_id: string
  course_id: string
  user_id: string
  passed: boolean
  score: number
  attempt_number: number
  created_at: string
}

export type CourseMaterial = {
  id: string
  section_id: string
  course_id: string
  file_name: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

export type JournalEntry = {
  id: string
  assignment_id: string
  approval_status: string | null
  approved_at: string | null
}

// ── Реальные вызовы backend ──────────────────────────────────────────

/**
 * GET /functions/v1/assignments?course_id=&user_id=
 * Возвращает первую запись (на (user_id, course_id) обычно одна assignment).
 */
export async function getAssignment(
  courseId: string,
  userId: string,
): Promise<Assignment | null> {
  const items = await getAssignments({ course_id: courseId, user_id: userId })
  if (items.length === 0) return null
  const a = items[0]
  return {
    id: a.id,
    course_id: a.course_id,
    user_id: a.user_id,
    expires_at: a.expires_at,
    allow_test_retake: a.allow_test_retake ?? undefined,
  }
}

/**
 * GET /functions/v1/courses → фильтруем по id на клиенте
 * (бэкенд не имеет отдельного `/courses/:id`).
 */
export async function getCourse(courseId: string): Promise<Course | null> {
  const items = await getCoursesList()
  const found = items.find((c) => c.id === courseId)
  if (!found) return null
  return mapBackendCourse(found)
}

/** GET /functions/v1/course-sections?course_id= */
export async function getCourseSections(courseId: string): Promise<CourseSection[]> {
  const items = await readCourseSections({ course_id: courseId })
  return items.map((s) => ({
    id: s.id,
    course_id: s.course_id,
    title: s.title ?? '',
    description: s.description,
    order_index: s.order_index ?? 0,
  }))
}

/** GET /functions/v1/course-videos?course_id= */
export async function getCourseVideos(courseId: string): Promise<CourseVideo[]> {
  const items = await readCourseVideos({ course_id: courseId })
  return items.map((v) => ({
    id: v.id,
    course_id: v.course_id,
    section_id: v.section_id,
    title: v.title ?? '',
    description: v.description,
    video_url: v.video_url ?? '',
    duration_seconds: v.duration_seconds,
    order_index: v.order_index ?? 0,
  }))
}

const ZERO_SECTION_ID = '00000000-0000-0000-0000-000000000000'

/**
 * Маппинг элемента из GET /functions/v1/courses/:id/tests (learning, JSONB `questions` в ответе).
 */
function mapLearningCourseTestPayload(row: Record<string, unknown>, courseId: string): CourseTest {
  const sid = row.section_id
  const sectionStr = sid == null || sid === '' ? null : String(sid)
  const section_id = sectionStr && sectionStr !== ZERO_SECTION_ID ? sectionStr : null

  const rawQ = row.questions
  const questions = Array.isArray(rawQ) ? rawQ : []

  return {
    id: String(row.id ?? ''),
    course_id: String(row.course_id ?? courseId),
    section_id,
    title: String(row.title ?? ''),
    description: (row.description as string) ?? null,
    questions,
    passing_score:
      row.passing_score == null || row.passing_score === ''
        ? null
        : Number(row.passing_score),
    time_limit_minutes:
      row.time_limit_minutes == null
        ? null
        : typeof row.time_limit_minutes === 'number'
          ? row.time_limit_minutes
          : Number(row.time_limit_minutes),
    allow_retake: Boolean(row.allow_retake),
    order_index: Number(row.order_index ?? 0),
  }
}

/**
 * GET /functions/v1/courses/:courseId/tests — полные тесты с вопросами (как в админ-редакторе).
 * Используется сотрудником, org-admin и экраном курса; read-эндпоинт GET /tests без `questions` не подходит.
 */
export async function getCourseTests(courseId: string): Promise<CourseTest[]> {
  const raw = await apiClient.get<BackendListResponse<Record<string, unknown>>>(
    `/functions/v1/courses/${encodeURIComponent(courseId)}/tests`,
  )
  const { items } = normalizeList(raw)
  return items.map((row) => mapLearningCourseTestPayload(row, courseId))
}

/** GET /functions/v1/video-progress?course_id=&user_id= */
export async function getVideoProgress(
  courseId: string,
  userId: string,
): Promise<VideoProgress[]> {
  const items = await readVideoProgress({ course_id: courseId, user_id: userId })
  return items.map((v) => ({
    video_id: v.video_id,
    course_id: v.course_id,
    user_id: v.user_id,
    watched_seconds: v.watched_seconds ?? 0,
    is_completed: v.is_completed ?? false,
    last_watched_at: v.last_watched_at ?? undefined,
  }))
}

/**
 * POST /functions/v1/video-progress/upsert
 * Upsert прогресса видео из плеера. user_id backend подставит сам из JWT.
 */
export async function upsertVideoProgress(
  progress: Omit<VideoProgress, 'user_id'>,
): Promise<void> {
  await apiClient.post<{ ok?: boolean }>('/functions/v1/video-progress/upsert', {
    video_id: progress.video_id,
    course_id: progress.course_id,
    watched_seconds: progress.watched_seconds,
    is_completed: progress.is_completed,
    last_watched_at: progress.last_watched_at,
  })
}

/** GET /functions/v1/test-results?course_id=&user_id= */
export async function getTestResults(
  courseId: string,
  userId: string,
): Promise<TestResult[]> {
  const items = await readTestResults({ course_id: courseId, user_id: userId })
  return items.map((r) => ({
    id: r.id,
    test_id: r.test_id,
    course_id: r.course_id,
    user_id: r.user_id,
    passed: r.passed ?? false,
    score: r.score ?? 0,
    attempt_number: r.attempt_number ?? 0,
    created_at: r.created_at ?? '',
  }))
}

/** GET /functions/v1/course-section-materials?course_id= */
export async function getCourseMaterials(courseId: string): Promise<CourseMaterial[]> {
  const items = await getCourseSectionMaterials({ course_id: courseId })
  return items.map((m) => ({
    id: m.id,
    section_id: m.section_id ?? '',
    course_id: m.course_id ?? courseId,
    file_name: m.file_name ?? '',
    file_path: m.file_path ?? '',
    file_size: m.file_size,
    mime_type: m.mime_type,
    created_at: m.created_at ?? '',
  }))
}

/** GET /functions/v1/journal-entries?assignment_id= */
export async function getJournalEntry(assignmentId: string): Promise<JournalEntry | null> {
  const items = await getJournalEntries({ assignment_id: assignmentId })
  if (items.length === 0) return null
  const e = items[0]
  return {
    id: e.id,
    assignment_id: e.assignment_id,
    approval_status: e.approval_status,
    approved_at: e.approved_at,
  }
}

/**
 * GET /functions/v1/courses + GET /functions/v1/assignments?user_id=<self>
 * Бэкенд сам ограничит выборку по caller (см. read_service.ListCourses includeAll=false для employee).
 */
export async function getMyCourses(): Promise<
  Array<{ course: Course; assignment: Assignment }>
> {
  const [courses, assignments] = await Promise.all([
    getCoursesList(),
    getAssignments(),
  ])
  const byCourse = new Map<string, (typeof assignments)[number]>()
  for (const a of assignments) {
    if (!byCourse.has(a.course_id)) byCourse.set(a.course_id, a)
  }
  const out: Array<{ course: Course; assignment: Assignment }> = []
  for (const c of courses) {
    const a = byCourse.get(c.id)
    if (!a) continue
    out.push({
      course: mapBackendCourse(c),
      assignment: {
        id: a.id,
        course_id: a.course_id,
        user_id: a.user_id,
        expires_at: a.expires_at,
        allow_test_retake: a.allow_test_retake ?? undefined,
      },
    })
  }
  return out
}

/**
 * GET /functions/v1/courses
 * Параметра `org_id` у бэкенда нет (см. read.go ListCoursesInput) — фильтрация по
 * организации происходит автоматически на стороне backend по роли вызывающего.
 */
export async function getOrgCourses(_orgId: string): Promise<Course[]> {
  const items = await getCoursesList()
  return items.map(mapBackendCourse)
}

/** GET /functions/v1/courses (super_admin → includeAll) */
export async function getAllCourses(): Promise<Course[]> {
  const items = await getCoursesList()
  return items.map(mapBackendCourse)
}

// ── helpers ──────────────────────────────────────────────────────────

function mapBackendCourse(
  c: import('./backendReads').CourseListItem,
): Course {
  return {
    id: c.id,
    title: c.title ?? '',
    category: c.category ?? null,
    description: c.description ?? null,
    status: (c.status === 'published' ? 'published' : 'draft') as 'published' | 'draft',
    created_at: c.created_at ?? '',
    responsible_person_id: c.responsible_person_id ?? null,
    responsible_person: null,
  }
}
