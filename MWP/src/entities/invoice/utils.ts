export function generateInvoiceNumber(): string {
  // Простой вариант: SK-YYYYMMDD-XXXX
  // где XXXX — случайное или инкрементное число
  const date = new Date()
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const random = Math.floor(Math.random() * 9000) + 1000
  return `SK-${y}${m}${d}-${random}`
}

export function formatInvoiceDate(date: Date = new Date()): string {
  // Формат: DD.MM.YYYY
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}.${month}.${year}`
}

