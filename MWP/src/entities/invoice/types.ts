// Тип для одного элемента счета (курса)
export type InvoiceItem = {
  courseName: string
  courseCategory?: string | null
  pricePerEmployee: number     // Цифровое значение цены за единицу (сотрудника/курс)
  employeesCount: number
  paymentType: 'company' | 'employee'  // Тип оплаты: на компанию или на человека
  totalAmount: number          // Сумма для этого курса = pricePerEmployee * employeesCount
}

export type InvoiceData = {
  invoiceNumber: string        // Номер счета, генерируемый автоматически
  invoiceDate: string          // Дата счета (в формате YYYY-MM-DD или локальном формате)
  // Поддержка нескольких курсов (новый формат)
  items: InvoiceItem[]
  totalAmount: number          // Итоговая сумма по всем курсам
  currency: string             // Например, "KZT"
  companyName: string
  bin: string
  legalAddress: string
  iban: string
  bankName: string
  bik: string
  contactFullName: string
  contactPosition?: string | null
  contactPhone: string
  contactEmail: string
  comment?: string | null
  // Обратная совместимость со старым форматом (для одного курса)
  courseName?: string
  courseCategory?: string | null
  pricePerEmployee?: number
  employeesCount?: number
}




