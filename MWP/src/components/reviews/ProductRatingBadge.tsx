import { StarRating } from './StarRating'

interface Props {
  avg: number
  count: number
}

export const ProductRatingBadge = ({ avg, count }: Props) => (
  <div className="flex items-center gap-2">
    <StarRating value={Math.round(avg)} readonly size="sm" />
    <span className="text-xs text-gray-400">
      {avg > 0 ? `${avg.toFixed(1)} (${count})` : 'Нет отзывов'}
    </span>
  </div>
)
