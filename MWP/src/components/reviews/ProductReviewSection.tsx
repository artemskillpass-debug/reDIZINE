import { useState, useEffect, useCallback } from 'react'
import { Building2 } from 'lucide-react'
import { authService } from '@/lib/authService'
import { apiClient } from '@/lib/apiClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import {
  getOrganizations,
  getProductReviews,
  getProfiles,
} from '@/shared/api/backendReads'
import { useAuthInfo } from '@/hooks/useAuthInfo'
import { ProductReview } from '@/shared/types'
import { StarRating } from './StarRating'

interface Props {
  productId: string
}

export const ProductReviewSection = ({ productId }: Props) => {
  const { role } = useAuthInfo()
  const isOrgAdmin = role === 'org_admin'

  const [userId, setUserId] = useState<string | null>(null)
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [myReview, setMyReview] = useState<ProductReview | null>(null)
  const [loadingReviews, setLoadingReviews] = useState(true)

  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    authService.getCurrentUser().then((user) => setUserId(user?.id ?? null))
  }, [])

  const loadReviews = useCallback(async () => {
    setLoadingReviews(true)

    try {
      // GET /functions/v1/product-reviews?product_id=...
      const data = await getProductReviews({ product_id: productId })

      // Сортировка по created_at DESC — на клиенте (backend сортировку не гарантирует).
      const sorted = [...data].sort((a, b) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0
        return tb - ta
      })

      if (sorted.length === 0) {
        setReviews([])
        return
      }

      // Дотягиваем профили рецензентов и их организации отдельными запросами
      // (backend не поддерживает join'ы и фильтр id IN (...), поэтому берём общий
      // список и фильтруем на клиенте).
      const reviewerIds = new Set(sorted.map((r) => r.reviewer_id).filter(Boolean))

      const [allProfiles, allOrgs] = await Promise.all([
        getProfiles().catch(() => []),
        getOrganizations().catch(() => []),
      ])

      const profiles = allProfiles.filter((p) => reviewerIds.has(p.id))
      const orgIds = new Set(
        profiles.map((p) => p.organization_id).filter(Boolean) as string[],
      )
      const orgMap: Record<string, string> = Object.fromEntries(
        allOrgs.filter((o) => orgIds.has(o.id)).map((o) => [o.id, o.name]),
      )

      const profileMap: Record<
        string,
        { email: string; full_name: string | null; org_name: string | null }
      > = Object.fromEntries(
        profiles.map((p) => [
          p.id,
          {
            email: p.email ?? '',
            full_name: p.full_name,
            org_name: p.organization_id ? (orgMap[p.organization_id] ?? null) : null,
          },
        ]),
      )

      setReviews(
        sorted.map(
          (r) =>
            ({
              ...r,
              reviewer: profileMap[r.reviewer_id] ?? null,
            }) as unknown as ProductReview,
        ),
      )
    } catch (err) {
      console.warn('[ProductReviewSection] product-reviews load failed:', err)
      setReviews([])
    } finally {
      setLoadingReviews(false)
    }
  }, [productId])

  const loadMyReview = useCallback(
    async (uid: string) => {
      try {
        const data = await getProductReviews({ product_id: productId, user_id: uid })
        const mine = data.find((r) => r.reviewer_id === uid) ?? null
        if (mine) {
          setMyReview(mine as unknown as ProductReview)
          setRating(mine.rating ?? 0)
          setComment(mine.comment ?? '')
        } else {
          setMyReview(null)
        }
      } catch (err) {
        console.warn('[ProductReviewSection] my review load failed:', err)
        setMyReview(null)
      }
    },
    [productId],
  )

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  useEffect(() => {
    if (userId && isOrgAdmin) {
      loadMyReview(userId)
    }
  }, [userId, isOrgAdmin, loadMyReview])

  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : 0

  const handleSubmit = async () => {
    if (!rating || !userId) return
    setSaving(true)
    setSaveError(null)

    try {
      await apiClient.post('/functions/v1/product-reviews', {
        product_id: productId,
        reviewer_id: userId,
        rating,
        comment: comment.trim() || null,
      })
      await loadReviews()
      await loadMyReview(userId)
    } catch (err) {
      setSaveError('Не удалось сохранить отзыв')
      handleApiError(err, 'Ошибка при сохранении отзыва')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-6 space-y-5">
      {/* Общий рейтинг */}
      <div className="flex items-center gap-3 pb-4 border-b border-gray-700">
        <span className="text-3xl font-bold text-white">{avgRating.toFixed(1)}</span>
        <div className="space-y-1">
          <StarRating value={Math.round(avgRating)} readonly size="md" />
          <p className="text-xs text-gray-400">{reviews.length} отзывов</p>
        </div>
      </div>

      {/* Форма — только для org_admin */}
      {isOrgAdmin && userId && (
        <div className="bg-gray-800/60 rounded-xl p-4 space-y-3">
          <p className="text-sm font-semibold text-gray-200">
            {myReview ? 'Ваш отзыв' : 'Оставить отзыв'}
          </p>
          <StarRating value={rating} onChange={setRating} size="lg" />
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Комментарий (необязательно)..."
            rows={3}
            className="w-full bg-gray-700 text-white text-sm rounded-lg p-3 resize-none outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-500"
          />
          {saveError && <p className="text-xs text-red-400">{saveError}</p>}
          <button
            disabled={!rating || saving}
            onClick={handleSubmit}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {saving ? 'Сохранение...' : myReview ? 'Обновить отзыв' : 'Отправить отзыв'}
          </button>
        </div>
      )}

      {/* Список отзывов */}
      <div className="space-y-3">
        {loadingReviews && <p className="text-sm text-gray-400">Загрузка отзывов...</p>}
        {!loadingReviews && reviews.length === 0 && (
          <p className="text-sm text-gray-500">Отзывов пока нет. Будьте первым!</p>
        )}
        {reviews.map((review) => {
          const displayName = review.reviewer?.org_name ?? review.reviewer?.full_name ?? review.reviewer?.email ?? 'Организация'
          const isOrg = !!review.reviewer?.org_name
          const initials = displayName.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')

          return (
            <div key={review.id} className="rounded-xl border border-gray-700/60 bg-gray-800/40 p-4 space-y-3">
              {/* Шапка: аватар + название + дата */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Аватар-иконка */}
                  <div className="w-9 h-9 rounded-lg bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
                    {isOrg
                      ? <Building2 className="w-4 h-4 text-blue-400" />
                      : <span className="text-xs font-bold text-blue-400">{initials}</span>
                    }
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white leading-tight truncate">{displayName}</p>
                    {isOrg && (
                      <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        <Building2 className="w-2.5 h-2.5" />
                        Организация
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs text-gray-500 shrink-0 mt-0.5">
                  {new Date(review.created_at).toLocaleDateString('ru-RU')}
                </span>
              </div>

              {/* Звёзды */}
              <StarRating value={review.rating} readonly size="sm" />

              {/* Комментарий */}
              {review.comment && (
                <p className="text-sm text-gray-300 leading-relaxed border-t border-gray-700/50 pt-2">
                  {review.comment}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
