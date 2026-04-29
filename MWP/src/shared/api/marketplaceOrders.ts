/**
 * ЭТАП E — Marketplace orders CRUD
 * MIGRATION: Supabase → custom backend
 * TODO(backend): CRUD /functions/v1/marketplace-orders
 * Все функции — TODO stubs. Читают activeOrganizationId из localStorage для buyer org.
 */

import {
  getMyMarketplaceOrders as _getMyOrders,
  getVendorOrders as _getVendorOrders,
  getVendorOrdersPage as _getVendorOrdersPage,
  getAllMarketplaceOrders as _getAllOrders,
  createMarketplaceOrder as _createOrder,
  updateOrderStatus as _updateStatus,
  cancelOrder as _cancelOrder,
  confirmOrder as _confirmOrder,
} from './marketplaceApi'

export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export interface MarketplaceOrder {
  id: string
  product_id: string | null
  organization_id: string | null
  vendor_org_id: string | null
  requested_by: string | null
  quantity: number
  total_price: number | null
  message: string | null
  status: OrderStatus
  buyer_confirmed: boolean
  created_at: string
  updated_at: string
  product?: {
    id: string
    title: string
    description: string | null
    price: number
    image_url: string | null
    image_urls: string[] | null
    category: string | null
    type: string | null
  } | null
  buyer_org?: { id: string; name: string } | null
  vendor_org?: { id: string; name: string } | null
  requester?: { id: string; full_name: string | null; email: string | null } | null
}

export interface CreateOrderData {
  product_id: string
  vendor_org_id: string
  quantity?: number
  total_price?: number
  message?: string
}

// ── Re-exported via marketplaceApi (TODO stubs) ───────────────────────

export const createMarketplaceOrder = _createOrder
export const getMyMarketplaceOrders = _getMyOrders
export const getVendorOrders = _getVendorOrders
export const getVendorOrdersPage = _getVendorOrdersPage
export const getAllMarketplaceOrders = _getAllOrders
export const updateOrderStatus = _updateStatus
export const cancelOrder = _cancelOrder
export const confirmOrder = _confirmOrder

// ── Utilities ─────────────────────────────────────────────────────────

export function getOrderStatusLabel(status: OrderStatus, buyerConfirmed?: boolean): string {
  if (status === 'completed' && buyerConfirmed) return 'Завершён'
  switch (status) {
    case 'pending':     return 'В ожидании'
    case 'in_progress': return 'В процессе'
    case 'completed':   return 'Выполнено'
    case 'cancelled':   return 'Отменён'
    default:            return status
  }
}

export function getOrderStatusColor(status: OrderStatus, buyerConfirmed?: boolean): string {
  if (status === 'completed' && buyerConfirmed) return 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400'
  switch (status) {
    case 'pending':     return 'text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400'
    case 'in_progress': return 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400'
    case 'completed':   return 'text-purple-600 bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400'
    case 'cancelled':   return 'text-gray-500 bg-gray-100 dark:bg-gray-800 dark:text-gray-400'
    default:            return 'text-gray-500 bg-gray-100'
  }
}
