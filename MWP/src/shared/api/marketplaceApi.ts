/**
 * ЭТАП E — MARKETPLACE / REQUESTS / CERTIFICATES
 *
 * Реализованные backend endpoints (POST-мутации):
 *   POST /functions/v1/approve-access-request
 *   POST /functions/v1/approve-course-purchase
 *   POST /functions/v1/generate-certificate  (также action=download, action=delete)
 *   POST /functions/v1/chat-proxy            (публичный, без JWT)
 *
 * READ endpoints (подключены через backendReads.ts):
 *   GET /functions/v1/marketplace-items
 *   GET /functions/v1/marketplace-orders
 *   GET /functions/v1/access-requests
 *   GET /functions/v1/integration-requests
 *   GET /functions/v1/certificates
 *
 * Write-эндпоинтов для marketplace-items/orders на backend пока нет —
 * соответствующие функции бросают исключение.
 */

import { apiClient } from '@/lib/apiClient'
import {
  getMarketplaceItemsList,
  getMarketplaceOrdersList,
  getMarketplaceOrdersPaginated,
  getAccessRequests as readAccessRequests,
  getIntegrationRequests as readIntegrationRequests,
  getCertificates as readCertificates,
  type MarketplaceItemListItem,
  type MarketplaceOrderListItem,
} from './backendReads'
import type { MarketplaceItem, CreateMarketplaceItemData, UpdateMarketplaceItemData } from './marketplace'
import type { MarketplaceOrder, CreateOrderData } from './marketplaceOrders'
import { getBackendBaseUrl } from '@/lib/backendBaseUrl'

// ── Re-exports ────────────────────────────────────────────────────────
//
// Approve-сценарии (Блок 2) вынесены в отдельный модуль src/shared/api/requestsApi.ts
// с полной типизацией. Здесь оставляем ре-экспорт для обратной совместимости
// импортов `from '@/shared/api/marketplaceApi'`.

export {
  approveAccessRequest,
  approveCoursePurchase,
} from './requestsApi'
export type {
  ApproveAccessRequestPayload,
  ApproveAccessRequestResponse,
  ApproveCoursePurchasePayload,
  ApproveCoursePurchaseResponse,
} from './requestsApi'

// ── Response types ────────────────────────────────────────────────────

export interface GenerateCertificateResponse {
  ok: boolean
  where?: string
  error?: string
  certificate_id?: string
  pdf_path?: string
  signed_url?: string
}

export interface ChatProxyResponse {
  reply: string
  sessionId?: string
  error?: string
}

// ── Mutations (реальные backend вызовы) ───────────────────────────────

/**
 * Сгенерировать сертификат.
 * POST /functions/v1/generate-certificate
 */
export async function generateCertificate(payload: {
  type?: string
  employee_id?: string
  organization_id?: string
  course_id?: string
  course_title?: string
  debug?: boolean
}): Promise<GenerateCertificateResponse> {
  return apiClient.post<GenerateCertificateResponse>('/functions/v1/generate-certificate', payload)
}

/**
 * Скачать сертификат (action=download).
 * POST /functions/v1/generate-certificate
 */
export async function downloadCertificate(
  certificateId: string
): Promise<GenerateCertificateResponse> {
  return apiClient.post<GenerateCertificateResponse>('/functions/v1/generate-certificate', {
    action: 'download',
    certificate_id: certificateId,
  })
}

/**
 * Удалить сертификат (action=delete).
 * POST /functions/v1/generate-certificate
 */
export async function deleteCertificate(
  certificateId: string,
  certificateType: string
): Promise<GenerateCertificateResponse> {
  return apiClient.post<GenerateCertificateResponse>('/functions/v1/generate-certificate', {
    action: 'delete',
    certificate_id: certificateId,
    certificate_type: certificateType,
  })
}

function getBackendUrl(): string {
  return getBackendBaseUrl()
}

/**
 * Публичный chat-proxy для лендинга.
 * POST /functions/v1/chat-proxy  (публичный endpoint, без JWT)
 *
 * Защита — секрет в заголовке `x-chat-secret`. Секрет читается из
 * VITE_CHAT_SECRET и должен совпадать с CHAT_SECRET на бэкенде.
 */
export async function chatProxy(payload: {
  message: string
  sessionId?: string
  userId?: string | null
}): Promise<ChatProxyResponse> {
  const chatSecret = import.meta.env.VITE_CHAT_SECRET as string | undefined
  if (!chatSecret) {
    throw new Error(
      'VITE_CHAT_SECRET не настроен. Добавьте переменную окружения в .env.local',
    )
  }

  const res = await fetch(`${getBackendUrl()}/functions/v1/chat-proxy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-chat-secret': chatSecret,
    },
    body: JSON.stringify({
      message: payload.message,
      sessionId: payload.sessionId,
      userId: payload.userId ?? null,
    }),
  })

  let data: ChatProxyResponse
  try {
    data = (await res.json()) as ChatProxyResponse
  } catch {
    throw new Error(`Неверный формат ответа сервера (HTTP ${res.status})`)
  }

  if (!res.ok) {
    throw new Error(data?.error || `Ошибка сервера: ${res.status}`)
  }
  if (!data?.reply) {
    throw new Error('Ответ сервера не содержит reply')
  }
  return data
}

// ── READ операции (подключены к реальному backend) ───────────────────

/**
 * GET /functions/v1/marketplace-items?status=active&is_published=true
 * Витрина для покупателей: только опубликованные.
 */
export async function getMarketplaceItems(): Promise<MarketplaceItem[]> {
  const items = await getMarketplaceItemsList({ status: 'active', is_published: true })
  return items.map(mapMarketplaceItem)
}

/**
 * GET /functions/v1/marketplace-items  (без фильтров — backend сам ограничит по роли).
 */
export async function getAllMarketplaceItems(): Promise<MarketplaceItem[]> {
  const items = await getMarketplaceItemsList()
  return items.map(mapMarketplaceItem)
}

/**
 * GET /functions/v1/marketplace-items + локальная фильтрация по id.
 * (Бэкенд не предоставляет /marketplace-items/:id.)
 */
export async function getMarketplaceItemById(id: string): Promise<MarketplaceItem | null> {
  const items = await getMarketplaceItemsList()
  const found = items.find((m) => m.id === id)
  return found ? mapMarketplaceItem(found) : null
}

/** POST /functions/v1/marketplace-items */
export async function createMarketplaceItem(
  data: CreateMarketplaceItemData,
): Promise<MarketplaceItem> {
  return apiClient.post<MarketplaceItem>('/functions/v1/marketplace-items', data)
}

/** PATCH /functions/v1/marketplace-items/:id */
export async function updateMarketplaceItem(
  id: string,
  data: UpdateMarketplaceItemData,
): Promise<MarketplaceItem> {
  return apiClient.patch<MarketplaceItem>(`/functions/v1/marketplace-items/${id}`, data)
}

/** DELETE /functions/v1/marketplace-items/:id */
export async function deleteMarketplaceItem(id: string): Promise<void> {
  await apiClient.delete<{ ok?: boolean }>(`/functions/v1/marketplace-items/${id}`)
}

/**
 * GET /functions/v1/marketplace-orders — заказы текущей организации (buyer).
 * Backend сам ограничивает выборку по caller.organization_id.
 */
export async function getMyMarketplaceOrders(): Promise<MarketplaceOrder[]> {
  const items = await getMarketplaceOrdersList()
  return items.map(mapMarketplaceOrder)
}

/**
 * GET /functions/v1/marketplace-orders?vendor_org_id=<self> — заказы у вендора.
 * Если caller — vendor, backend применяет фильтр самостоятельно.
 */
export async function getVendorOrders(): Promise<MarketplaceOrder[]> {
  const items = await getMarketplaceOrdersList()
  return items.map(mapMarketplaceOrder)
}

export async function getVendorOrdersPage(params?: {
  status?: string
  page?: number
  page_size?: number
}): Promise<{
  items: MarketplaceOrder[]
  total: number
  page: number
  page_size: number
  has_next: boolean
}> {
  const result = await getMarketplaceOrdersPaginated(params)
  return {
    items: result.items.map(mapMarketplaceOrder),
    total: result.total,
    page: result.page,
    page_size: result.page_size,
    has_next: result.has_next,
  }
}

/** GET /functions/v1/marketplace-orders (для super_admin — все заказы). */
export async function getAllMarketplaceOrders(): Promise<MarketplaceOrder[]> {
  const items = await getMarketplaceOrdersList()
  return items.map(mapMarketplaceOrder)
}

/** POST /functions/v1/marketplace-orders */
export async function createMarketplaceOrder(
  data: CreateOrderData,
): Promise<MarketplaceOrder> {
  return apiClient.post<MarketplaceOrder>('/functions/v1/marketplace-orders', data)
}

/** PATCH /functions/v1/marketplace-orders/:id/status */
export async function updateOrderStatus(
  id: string,
  status: 'in_progress' | 'completed',
): Promise<void> {
  await apiClient.patch<{ ok?: boolean }>(
    `/functions/v1/marketplace-orders/${id}/status`,
    { status },
  )
}

/** PATCH /functions/v1/marketplace-orders/:id/cancel */
export async function cancelOrder(id: string): Promise<void> {
  await apiClient.patch<{ ok?: boolean }>(
    `/functions/v1/marketplace-orders/${id}/cancel`,
  )
}

/** PATCH /functions/v1/marketplace-orders/:id/confirm */
export async function confirmOrder(id: string): Promise<void> {
  await apiClient.patch<{ ok?: boolean }>(
    `/functions/v1/marketplace-orders/${id}/confirm`,
  )
}

/** GET /functions/v1/access-requests (super_admin only). */
export async function getAccessRequests(params?: {
  status?: string
}): Promise<unknown[]> {
  return readAccessRequests(params)
}

/** GET /functions/v1/integration-requests */
export async function getIntegrationRequests(params?: {
  organization_id?: string
  status?: string
}): Promise<unknown[]> {
  return readIntegrationRequests(params)
}

/**
 * GET /functions/v1/certificates
 * Backend принимает: user_id, organization_id, course_id (см. catalog.go).
 * Сохраняем старые имена параметров для обратной совместимости.
 */
export async function getCertificates(params?: {
  employee_id?: string
  org_id?: string
  course_id?: string
}): Promise<unknown[]> {
  return readCertificates({
    user_id: params?.employee_id,
    organization_id: params?.org_id,
    course_id: params?.course_id,
  })
}

// ── маппинг: backend list-item → UI-шаблонные типы ────────────────────

function mapMarketplaceItem(m: MarketplaceItemListItem): MarketplaceItem {
  return {
    id: m.id,
    title: m.title ?? '',
    description: m.description ?? null,
    company_name: m.company_name ?? '',
    company_description: m.company_description ?? null,
    price: m.price ?? 0,
    currency: m.currency ?? 'KZT',
    image_url: m.image_url ?? null,
    image_urls: null,
    category: m.category ?? null,
    status: ((m.status as 'active' | 'inactive' | 'draft') ?? 'draft'),
    is_published: m.is_published,
    vendor_id: m.vendor_id ?? null,
    created_by: m.created_by ?? '',
    created_at: m.created_at ?? '',
    updated_at: '',
  }
}

function mapMarketplaceOrder(o: MarketplaceOrderListItem): MarketplaceOrder {
  return {
    id: o.id,
    product_id: o.product_id ?? null,
    organization_id: o.organization_id ?? null,
    vendor_org_id: o.vendor_org_id ?? null,
    requested_by: o.requested_by ?? null,
    quantity: o.quantity ?? 0,
    total_price: o.total_price ?? null,
    message: o.message ?? null,
    status: (o.status as MarketplaceOrder['status']) ?? 'pending',
    buyer_confirmed: o.buyer_confirmed,
    created_at: o.created_at ?? '',
    updated_at: o.updated_at ?? '',
    product: null,
    buyer_org: null,
    vendor_org: null,
    requester: null,
  }
}
