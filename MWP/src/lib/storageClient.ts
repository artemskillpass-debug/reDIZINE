/**
 * Тонкий клиент для backend-storage (multipart upload, signed url, delete).
 *
 * Backend endpoints (см. backend/internal/transport/http/handler/storage.go):
 *   POST   /functions/v1/storage/upload        (multipart: file, folder)
 *   POST   /functions/v1/storage/signed-url    (json:    file_path | folder)
 *   DELETE /functions/v1/storage/object        (query:   file_path)
 *   POST   /functions/v1/documents             (multipart: file, user_id?, category)
 *   DELETE /functions/v1/documents/:id
 *   POST   /functions/v1/avatar-upload         (multipart: file, profile_id?)
 *
 * Авторизация: Authorization: Bearer <jwt> добавляется автоматически.
 */
import { apiClient } from './apiClient'
import { authService } from './authService'
import { getBackendBaseUrl } from './backendBaseUrl'

const BACKEND_URL = getBackendBaseUrl()

export interface StorageObject {
  filename: string
  file_path: string
  file_url: string
  file_size: number
  mime_type: string
}

interface UploadResponse {
  ok?: boolean
  OK?: boolean
  error?: string
  Error?: string
  where?: string
  Where?: string
  object?: StorageObject
}

interface SignedURLResponse {
  ok?: boolean
  OK?: boolean
  url?: string
  error?: string
}

interface AvatarUploadResponse {
  ok?: boolean
  OK?: boolean
  profile_id?: string
  avatar_url?: string
  file_path?: string
  error?: string
}

interface DocumentResponse {
  ok?: boolean
  OK?: boolean
  document?: {
    id: string
    user_id: string
    category: string
    filename: string
    file_url: string
    file_path: string
    file_size: number
    mime_type: string
    created_at?: string
    updated_at?: string
  }
  error?: string
}

async function multipartFetch<T>(path: string, form: FormData): Promise<T> {
  const token = authService.getToken()
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  })
  let data: T
  try {
    data = (await res.json()) as T
  } catch {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return {} as T
  }
  if (!res.ok) {
    const msg =
      (data as { error?: string; message?: string })?.error ??
      (data as { error?: string; message?: string })?.message ??
      `HTTP ${res.status}`
    const err = new Error(msg) as Error & { status: number }
    err.status = res.status
    throw err
  }
  return data
}

/**
 * POST /functions/v1/storage/upload
 * @param folder подпапка ('avatars', 'documents', 'products', 'course-materials' и т.д.)
 */
export async function uploadStorageObject(
  file: File,
  folder: string,
): Promise<StorageObject> {
  const form = new FormData()
  form.append('file', file)
  form.append('folder', folder)
  const data = await multipartFetch<UploadResponse>('/functions/v1/storage/upload', form)
  if (!data.object) {
    throw new Error(data.error ?? data.Error ?? 'Empty upload response')
  }
  return data.object
}

/** POST /functions/v1/storage/signed-url */
export async function getSignedURL(input: {
  file_path?: string
  folder?: string
}): Promise<string> {
  const data = await apiClient.post<SignedURLResponse>(
    '/functions/v1/storage/signed-url',
    input,
  )
  if (!data.url) throw new Error(data.error ?? 'Empty signed URL')
  return data.url
}

/** DELETE /functions/v1/storage/object?file_path=... */
export async function deleteStorageObject(filePath: string): Promise<void> {
  const url = `/functions/v1/storage/object?file_path=${encodeURIComponent(filePath)}`
  await apiClient.delete<{ ok?: boolean }>(url)
}

/** POST /functions/v1/documents (multipart) */
export async function uploadDocument(
  file: File,
  category: string,
  userId?: string,
): Promise<NonNullable<DocumentResponse['document']>> {
  const form = new FormData()
  form.append('file', file)
  form.append('category', category)
  if (userId) form.append('user_id', userId)
  const data = await multipartFetch<DocumentResponse>('/functions/v1/documents', form)
  if (!data.document) {
    throw new Error(data.error ?? 'Empty document response')
  }
  return data.document
}

/** DELETE /functions/v1/documents/:id */
export async function deleteDocument(documentId: string): Promise<void> {
  await apiClient.delete<{ ok?: boolean }>(`/functions/v1/documents/${documentId}`)
}

/**
 * POST /functions/v1/course-section-materials (multipart)
 * form: course_id, section_id, file
 */
export async function uploadCourseSectionMaterial(
  file: File,
  courseId: string,
  sectionId: string,
): Promise<{
  id: string
  course_id: string
  section_id: string
  file_name: string
  file_path: string
  file_size: number
  mime_type: string
  created_at?: string
}> {
  const form = new FormData()
  form.append('file', file)
  form.append('course_id', courseId)
  form.append('section_id', sectionId)
  const data = await multipartFetch<{
    ok?: boolean
    error?: string
    material?: {
      id: string
      course_id: string
      section_id: string
      file_name: string
      file_path: string
      file_size: number
      mime_type: string
      created_at?: string
    }
  }>('/functions/v1/course-section-materials', form)
  if (!data.material) throw new Error(data.error ?? 'Empty material response')
  return data.material
}

/** GET /functions/v1/course-section-materials/:id/download → { url } */
export async function getCourseSectionMaterialDownloadURL(
  materialId: string,
): Promise<string> {
  const data = await apiClient.get<{ ok?: boolean; url?: string; error?: string }>(
    `/functions/v1/course-section-materials/${materialId}/download`,
  )
  if (!data.url) throw new Error(data.error ?? 'Empty download URL')
  return data.url
}

/** DELETE /functions/v1/course-section-materials/:id */
export async function deleteCourseSectionMaterial(materialId: string): Promise<void> {
  await apiClient.delete<{ ok?: boolean }>(
    `/functions/v1/course-section-materials/${materialId}`,
  )
}

/** POST /functions/v1/avatar-upload (multipart) */
export async function uploadAvatar(
  file: File,
  profileId?: string,
): Promise<{ avatar_url: string; file_path: string; profile_id: string }> {
  const form = new FormData()
  form.append('file', file)
  if (profileId) form.append('profile_id', profileId)
  const data = await multipartFetch<AvatarUploadResponse>(
    '/functions/v1/avatar-upload',
    form,
  )
  if (!data.avatar_url || !data.file_path || !data.profile_id) {
    throw new Error(data.error ?? 'Empty avatar upload response')
  }
  return {
    avatar_url: data.avatar_url,
    file_path: data.file_path,
    profile_id: data.profile_id,
  }
}
