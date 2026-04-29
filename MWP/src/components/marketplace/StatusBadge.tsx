import Badge from '@/shared/ui/Badge'

type ProductStatus = 'pending' | 'approved' | 'rejected'
type ItemStatus = 'active' | 'draft' | 'inactive'

interface ProductStatusBadgeProps {
  status: ProductStatus
  size?: 'sm' | 'md'
}

interface ItemStatusBadgeProps {
  status: ItemStatus
  size?: 'sm' | 'md'
}

interface ActiveBadgeProps {
  isActive: boolean
  size?: 'sm' | 'md'
}

export function ProductStatusBadge({ status, size = 'sm' }: ProductStatusBadgeProps) {
  const map: Record<ProductStatus, { variant: 'warning' | 'success' | 'error'; label: string }> = {
    pending: { variant: 'warning', label: 'На модерации' },
    approved: { variant: 'success', label: 'Одобрено' },
    rejected: { variant: 'error', label: 'Отклонено' },
  }
  const { variant, label } = map[status]
  return <Badge variant={variant} size={size}>{label}</Badge>
}

export function ItemStatusBadge({ status, size = 'sm' }: ItemStatusBadgeProps) {
  const map: Record<ItemStatus, { variant: 'success' | 'neutral'; label: string }> = {
    active: { variant: 'success', label: 'Активен' },
    draft: { variant: 'neutral', label: 'Черновик' },
    inactive: { variant: 'neutral', label: 'Неактивен' },
  }
  const { variant, label } = map[status]
  return <Badge variant={variant} size={size}>{label}</Badge>
}

export function ActiveBadge({ isActive, size = 'sm' }: ActiveBadgeProps) {
  return (
    <Badge variant={isActive ? 'success' : 'neutral'} size={size}>
      {isActive ? 'Активен' : 'Неактивен'}
    </Badge>
  )
}
