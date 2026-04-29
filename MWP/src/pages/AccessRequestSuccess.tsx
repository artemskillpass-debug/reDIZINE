import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'

// Иконка успеха
const CheckCircle = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

export default function AccessRequestSuccess() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen flex items-center justify-center py-20 px-4">
        <Card padding="lg" className="max-w-md w-full text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-6">
            <CheckCircle className="w-8 h-8 text-primary" />
          </div>
          <h1 className="font-bold text-2xl mb-4 text-neutral dark:text-white">
            {t('accessRequest.success.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {t('accessRequest.success.message')}
          </p>
          <Link to="/">
            <Button className="w-full">Вернуться на главную</Button>
          </Link>
        </Card>
    </div>
  )
}

