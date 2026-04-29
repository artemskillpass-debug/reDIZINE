import { useTranslation } from 'react-i18next'
import Button from '@/shared/ui/Button'
import type { InvoiceData, InvoiceItem } from '../types'

type Props = {
  invoice: InvoiceData
  onDownloadDocx: () => void
}

export function InvoicePreview({ invoice, onDownloadDocx }: Props) {
  const { t } = useTranslation()

  // Определяем элементы для отображения: поддерживаем новый формат (items) и старый (для обратной совместимости)
  const items: InvoiceItem[] = invoice.items && invoice.items.length > 0
    ? invoice.items
    : invoice.courseName && invoice.pricePerEmployee !== undefined && invoice.employeesCount !== undefined
    ? [{
        courseName: invoice.courseName,
        courseCategory: invoice.courseCategory,
        pricePerEmployee: invoice.pricePerEmployee,
        employeesCount: invoice.employeesCount,
        paymentType: 'employee', // По умолчанию для старого формата
        totalAmount: invoice.totalAmount,
      }]
    : []

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
          Счёт на оплату № {invoice.invoiceNumber}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          от {invoice.invoiceDate}
        </p>
      </div>

      {/* Плательщик */}
      <div className="space-y-2">
        <h4 className="font-semibold text-gray-900 dark:text-white text-sm uppercase">
          Плательщик
        </h4>
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-1 text-sm">
          <p className="text-gray-900 dark:text-white">
            <span className="font-medium">Организация:</span> {invoice.companyName}
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">БИН:</span> {invoice.bin}
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">Юридический адрес:</span> {invoice.legalAddress}
          </p>
        </div>
      </div>

      {/* Банковские реквизиты */}
      <div className="space-y-2">
        <h4 className="font-semibold text-gray-900 dark:text-white text-sm uppercase">
          Банковские реквизиты
        </h4>
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-1 text-sm">
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">Расчётный счёт (IBAN):</span> {invoice.iban}
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">Банк:</span> {invoice.bankName}
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">БИК:</span> {invoice.bik}
          </p>
        </div>
      </div>

      {/* Контактное лицо */}
      <div className="space-y-2">
        <h4 className="font-semibold text-gray-900 dark:text-white text-sm uppercase">
          Контактное лицо
        </h4>
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-1 text-sm">
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">ФИО:</span> {invoice.contactFullName}
          </p>
          {invoice.contactPosition && (
            <p className="text-gray-700 dark:text-gray-300">
              <span className="font-medium">Должность:</span> {invoice.contactPosition}
            </p>
          )}
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">Телефон:</span> {invoice.contactPhone}
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <span className="font-medium">E-mail:</span> {invoice.contactEmail}
          </p>
        </div>
      </div>

      {/* Таблица */}
      <div className="space-y-2">
        <h4 className="font-semibold text-gray-900 dark:text-white text-sm uppercase">
          Детали заказа
        </h4>
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                  Наименование
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                  Кол-во
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                  Цена
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                  Сумма
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {items.map((item, index) => (
                <tr key={index}>
                  <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                    {item.courseName}
                    {item.courseCategory && (
                      <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {item.courseCategory}
                      </span>
                    )}
                    <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Оплата: {item.paymentType === 'company' ? 'на организацию' : 'на сотрудника'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-700 dark:text-gray-300">
                    {item.employeesCount}
                  </td>
                  <td className="px-4 py-3 text-sm text-right text-gray-700 dark:text-gray-300">
                    {item.pricePerEmployee.toLocaleString('ru-RU')} {invoice.currency}
                  </td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900 dark:text-white">
                    {item.totalAmount.toLocaleString('ru-RU')} {invoice.currency}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                <td colSpan={3} className="px-4 py-3 text-right text-sm font-semibold text-gray-900 dark:text-white">
                  Итого к оплате:
                </td>
                <td className="px-4 py-3 text-right text-lg font-bold text-primary">
                  {invoice.totalAmount.toLocaleString('ru-RU')} {invoice.currency}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Комментарий */}
      {invoice.comment && (
        <div className="space-y-2">
          <h4 className="font-semibold text-gray-900 dark:text-white text-sm uppercase">
            Комментарий
          </h4>
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
            <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {invoice.comment}
            </p>
          </div>
        </div>
      )}

      {/* Кнопка скачивания */}
      <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button
          variant="primary"
          className="flex-1"
          onClick={onDownloadDocx}
        >
          Скачать счёт (Word)
        </Button>
      </div>
    </div>
  )
}



