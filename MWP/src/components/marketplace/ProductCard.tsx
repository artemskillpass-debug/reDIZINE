import { Eye, ShoppingCart } from 'lucide-react'
import type { MarketplaceItem } from '@/shared/api/marketplace'

export const CATEGORY_COLORS: Record<string, string> = {
  'Пожарная безопасность': '#ef4444',
  'Охрана труда': '#f59e0b',
  'СЭЗ': '#10b981',
  'Антитеррор': '#8b5cf6',
  'Оснащение для инвалидов ': '#3b82f6',
  'Другое': '#6b7280',
}

interface ProductCardProps {
  item: MarketplaceItem & { type?: string }
  inCart: boolean
  cartQty: number
  onAddToCart: (item: MarketplaceItem) => void
  onView: (item: MarketplaceItem) => void
}

function getInitials(title: string): string {
  return title
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

export function ProductCard({ item, inCart, cartQty, onAddToCart, onView }: ProductCardProps) {
  const categoryColor = CATEGORY_COLORS[item.category ?? ''] ?? CATEGORY_COLORS['Другое']
  const isService = item.type === 'service'

  return (
    <div
      className="group flex flex-col rounded-xl border border-gray-800 bg-gray-900 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-600 hover:shadow-xl hover:shadow-black/30 cursor-pointer"
      onClick={() => onView(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onView(item)}
    >
      {/* Верхний блок — фото или placeholder */}
      <div className="relative h-40 shrink-0 overflow-hidden bg-gradient-to-br from-gray-800 to-gray-700">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-700">
            <span className="text-3xl font-extrabold text-gray-500 select-none tracking-widest">
              {getInitials(item.title)}
            </span>
          </div>
        )}

        {/* Badge тип — top-left */}
        <span
          className={[
            'absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white',
            isService ? 'bg-purple-600/90' : 'bg-blue-600/90',
          ].join(' ')}
        >
          {isService ? 'Услуга' : 'Товар'}
        </span>

        {/* Badge категория — top-right */}
        {item.category && (
          <span
            className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
            style={{ backgroundColor: categoryColor + 'cc' }}
          >
            {item.category}
          </span>
        )}
      </div>

      {/* Тело карточки */}
      <div className="flex flex-col flex-1 p-4 gap-1">
        <h3 className="font-bold text-white leading-snug line-clamp-2" title={item.title}>
          {item.title}
        </h3>
        <p className="text-xs text-gray-500 mt-0.5 truncate">{item.company_name}</p>
        {item.description && (
          <p className="text-sm text-gray-400 line-clamp-2 mt-1 leading-relaxed">
            {item.description}
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-2 border-t border-gray-800 mt-auto">
        <span className="text-base font-extrabold text-blue-400 tabular-nums">
          {item.price.toLocaleString('ru-RU')} ₸
        </span>

        <div className="flex items-center gap-1.5">
          {/* Просмотр */}
          <button
            onClick={(e) => { e.stopPropagation(); onView(item) }}
            title="Просмотр"
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* В корзину */}
          <button
            onClick={(e) => { e.stopPropagation(); onAddToCart(item) }}
            title={inCart ? `В корзине (${cartQty})` : 'В корзину'}
            className={[
              'flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold text-white transition-colors',
              inCart
                ? 'bg-blue-700 hover:bg-blue-800'
                : 'bg-blue-600 hover:bg-blue-700',
            ].join(' ')}
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            {inCart ? `(${cartQty})` : 'В корзину'}
          </button>
        </div>
      </div>
    </div>
  )
}
