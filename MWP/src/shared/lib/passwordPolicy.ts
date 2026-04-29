/**
 * Политика паролей для ГТС: 8+ символов и как минимум по одному
 * символу из 4 классов (нижний регистр, верхний регистр, цифра, спецсимвол).
 * Соответствует validatePasswordPolicy() на бэкенде (Go).
 */

export const PASSWORD_MIN_LENGTH = 8

export interface PasswordChecks {
  length: boolean
  lower: boolean
  upper: boolean
  digit: boolean
  special: boolean
}

export interface PasswordValidationResult {
  /** true — пароль удовлетворяет всем требованиям политики. */
  valid: boolean
  /** Количество удовлетворённых проверок из 5 (0..5). */
  score: number
  /** Метка силы: weak|fair|good|strong. Используется для визуализации. */
  strength: 'empty' | 'weak' | 'fair' | 'good' | 'strong'
  /** Детализация — какие пункты ок, какие нет. */
  checks: PasswordChecks
  /** Человекочитаемое сообщение (пусто, если valid). */
  message: string
}

/**
 * Валидатор пароля. Возвращает подробный результат — удобно для отображения
 * подсказок в UI и для блокировки кнопки «Создать/Сохранить».
 */
export function validatePasswordPolicy(rawPassword: string): PasswordValidationResult {
  const password = rawPassword ?? ''

  const checks: PasswordChecks = {
    length: password.length >= PASSWORD_MIN_LENGTH,
    lower: /[a-zа-яё]/.test(password),
    upper: /[A-ZА-ЯЁ]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-zА-Яа-яЁё0-9]/.test(password),
  }

  const score =
    (checks.length ? 1 : 0) +
    (checks.lower ? 1 : 0) +
    (checks.upper ? 1 : 0) +
    (checks.digit ? 1 : 0) +
    (checks.special ? 1 : 0)

  let strength: PasswordValidationResult['strength'] = 'empty'
  if (password.length === 0) strength = 'empty'
  else if (score <= 2) strength = 'weak'
  else if (score === 3) strength = 'fair'
  else if (score === 4) strength = 'good'
  else strength = 'strong'

  const valid = checks.length && checks.lower && checks.upper && checks.digit && checks.special

  let message = ''
  if (!valid && password.length > 0) {
    const missing: string[] = []
    if (!checks.length) missing.push(`минимум ${PASSWORD_MIN_LENGTH} символов`)
    if (!checks.upper) missing.push('заглавная буква')
    if (!checks.lower) missing.push('строчная буква')
    if (!checks.digit) missing.push('цифра')
    if (!checks.special) missing.push('спецсимвол (!@#$…)')
    message = `Не хватает: ${missing.join(', ')}`
  }

  return { valid, score, strength, checks, message }
}

/**
 * Короткое, уже собранное сообщение для alert/toast, когда нет места под
 * полноценный индикатор силы.
 */
export function passwordPolicyHint(): string {
  return `Пароль должен содержать минимум ${PASSWORD_MIN_LENGTH} символов, заглавную и строчную буквы, цифру и спецсимвол.`
}
