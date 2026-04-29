import clsx from 'clsx'
import {
  PASSWORD_MIN_LENGTH,
  validatePasswordPolicy,
} from '../lib/passwordPolicy'

interface PasswordStrengthMeterProps {
  password: string
  /** Скрыть индикатор, если поле пустое. По умолчанию true. */
  hideWhenEmpty?: boolean
  className?: string
}

const STRENGTH_COLOR: Record<
  ReturnType<typeof validatePasswordPolicy>['strength'],
  string
> = {
  empty: 'bg-gray-200 dark:bg-gray-700',
  weak: 'bg-red-500',
  fair: 'bg-amber-500',
  good: 'bg-lime-500',
  strong: 'bg-emerald-500',
}

const STRENGTH_LABEL: Record<
  ReturnType<typeof validatePasswordPolicy>['strength'],
  string
> = {
  empty: '',
  weak: 'Слабый пароль',
  fair: 'Средний пароль',
  good: 'Хороший пароль',
  strong: 'Надёжный пароль',
}

/**
 * Визуальный индикатор силы пароля + чек-лист требований политики ГТС.
 * Подставляется под <input type="password"> и помогает пользователю понять,
 * что ещё нужно добавить (заглавная, цифра, спецсимвол …).
 */
export function PasswordStrengthMeter({
  password,
  hideWhenEmpty = true,
  className,
}: PasswordStrengthMeterProps) {
  const result = validatePasswordPolicy(password)

  if (hideWhenEmpty && password.length === 0) {
    return (
      <p className={clsx('mt-2 text-xs text-gray-500 dark:text-gray-400', className)}>
        Минимум {PASSWORD_MIN_LENGTH} символов, заглавная и строчная буквы,
        цифра и спецсимвол.
      </p>
    )
  }

  const bars = [0, 1, 2, 3, 4]

  return (
    <div className={clsx('mt-2 space-y-2', className)}>
      <div className="flex items-center gap-2">
        <div className="flex-1 flex gap-1">
          {bars.map((i) => (
            <div
              key={i}
              className={clsx(
                'h-1.5 flex-1 rounded-full transition-colors',
                i < result.score ? STRENGTH_COLOR[result.strength] : 'bg-gray-200 dark:bg-gray-700'
              )}
            />
          ))}
        </div>
        {password.length > 0 && (
          <span
            className={clsx('text-xs font-medium', {
              'text-red-600 dark:text-red-400': result.strength === 'weak',
              'text-amber-600 dark:text-amber-400': result.strength === 'fair',
              'text-lime-600 dark:text-lime-400': result.strength === 'good',
              'text-emerald-600 dark:text-emerald-400': result.strength === 'strong',
            })}
          >
            {STRENGTH_LABEL[result.strength]}
          </span>
        )}
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <Check ok={result.checks.length}>{`Минимум ${PASSWORD_MIN_LENGTH} символов`}</Check>
        <Check ok={result.checks.upper}>Заглавная буква (A-Z / А-Я)</Check>
        <Check ok={result.checks.lower}>Строчная буква (a-z / а-я)</Check>
        <Check ok={result.checks.digit}>Цифра (0-9)</Check>
        <Check ok={result.checks.special}>Спецсимвол (!@#$%^&*…)</Check>
      </ul>
    </div>
  )
}

function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li
      className={clsx('flex items-center gap-1.5', {
        'text-emerald-600 dark:text-emerald-400': ok,
        'text-gray-500 dark:text-gray-400': !ok,
      })}
    >
      <span
        className={clsx(
          'inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0',
          ok
            ? 'bg-emerald-500 text-white'
            : 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
        )}
        aria-hidden="true"
      >
        {ok ? '✓' : '•'}
      </span>
      <span>{children}</span>
    </li>
  )
}

export default PasswordStrengthMeter
