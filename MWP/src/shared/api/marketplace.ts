/**
 * ЭТАП E — Marketplace items CRUD
 * MIGRATION: 100% custom backend (Supabase удалён).
 *
 * Бэкенд:
 *   POST /functions/v1/marketplace-items / PATCH / DELETE — основные ручки;
 *   POST /functions/v1/storage/upload (folder=products|marketplace-items) — картинки.
 */

import { uploadStorageObject, deleteStorageObject } from '@/lib/storageClient'
import {
  getMarketplaceItems as _getItems,
  getAllMarketplaceItems as _getAllItems,
  getMarketplaceItemById as _getById,
  createMarketplaceItem as _create,
  updateMarketplaceItem as _update,
  deleteMarketplaceItem as _delete,
} from './marketplaceApi'

export type MarketplaceItem = {
  id: string
  title: string
  description: string | null
  company_name: string
  company_description: string | null
  company_phone?: string | null
  company_address?: string | null
  company_website?: string | null
  company_industry?: string | null
  company_contact_person?: string | null
  company_responsible_phone?: string | null
  company_responsible_email?: string | null
  company_accountant_phone?: string | null
  company_accountant_email?: string | null
  company_tech_phone?: string | null
  company_tech_email?: string | null
  company_manager_phone?: string | null
  company_manager_email?: string | null
  company_office_phone?: string | null
  company_office_email?: string | null
  price: number
  currency: string
  image_url: string | null
  image_urls?: string[] | null
  category: string | null
  status: 'active' | 'inactive' | 'draft'
  is_published: boolean
  vendor_id: string | null
  created_by: string
  created_at: string
  updated_at: string
}

export type CreateMarketplaceItemData = {
  title: string
  description?: string
  company_name: string
  company_description?: string
  price: number
  currency?: string
  image_url?: string
  category?: string
  status?: 'active' | 'inactive' | 'draft'
  is_published?: boolean
  vendor_id?: string | null
}

export type UpdateMarketplaceItemData = Partial<CreateMarketplaceItemData>

// ── Re-exported functions via marketplaceApi (TODO stubs) ─────────────

export const getMarketplaceItems = _getItems
export const getAllMarketplaceItems = _getAllItems
export const getMarketplaceItemById = _getById
export const createMarketplaceItem = _create
export const updateMarketplaceItem = _update
export const deleteMarketplaceItem = _delete

/**
 * STORAGE: загружаем картинки маркетплейса в backend `storage/upload`.
 * Возвращаем публичный URL (file_url) для сохранения в `marketplace_items.image_url`.
 */
export async function uploadMarketplaceImage(
  file: File,
  _itemId: string,
): Promise<string> {
  const obj = await uploadStorageObject(file, 'marketplace-items')
  return obj.file_url
}

export async function deleteMarketplaceImage(imageUrl: string): Promise<void> {
  const path = extractStoragePath(imageUrl)
  if (!path) return
  try {
    await deleteStorageObject(path)
  } catch (err) {
    console.warn('[marketplace] deleteMarketplaceImage failed:', err)
  }
}

export async function uploadProductImage(
  file: File,
  _userId: string,
  _productId: string,
): Promise<string> {
  const obj = await uploadStorageObject(file, 'products')
  return obj.file_url
}

export async function uploadProductImages(
  files: File[],
  userId: string,
  productId: string,
): Promise<string[]> {
  const urls: string[] = []
  for (const f of files) {
    urls.push(await uploadProductImage(f, userId, productId))
  }
  return urls
}

export async function deleteProductImage(imageUrl: string): Promise<void> {
  const path = extractStoragePath(imageUrl)
  if (!path) return
  try {
    await deleteStorageObject(path)
  } catch (err) {
    console.warn('[marketplace] deleteProductImage failed:', err)
  }
}

/**
 * Из публичного URL `https://api/files/products/abc.png` (или относительного пути)
 * вытаскиваем `file_path`, нужный backend для DELETE /storage/object.
 *
 * Backend кладёт файлы в подпапки и отдаёт через статический раздаточный путь
 * `/files/<folder>/...`. Если URL абсолютный — берём всё после `/files/`.
 */
function extractStoragePath(input: string): string | null {
  if (!input) return null
  const marker = '/files/'
  const idx = input.indexOf(marker)
  if (idx === -1) return input
  return input.slice(idx + marker.length)
}
