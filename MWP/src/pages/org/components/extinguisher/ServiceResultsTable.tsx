/**
 * Таблица «Результаты технического обслуживания огнетушителя»
 * — объединённый заголовок, sticky thead, overflow-x для широких экранов
 */
import { useRef } from 'react'

const TABLE_HEADERS = [
  'Дата и вид проведенного технического обслуживания',
  'Внешний вид и состояние узлов огнетушителя',
  'Полная масса огнетушителя',
  'Давление (при наличии индикатора давления) или масса газового баллона',
  'Состояние ходовой части передвижения огнетушителя',
  'Принятые меры по устранению отмеченных недостатков',
  'Должность, фамилия, инициалы и подпись ответственного лица',
]

const EMPTY_ROWS_COUNT = 12

type Props = {
  tableRef?: React.RefObject<HTMLDivElement | null>
}

export default function ServiceResultsTable({ tableRef }: Props) {
  const internalRef = useRef<HTMLDivElement>(null)
  const ref = tableRef ?? internalRef

  return (
    <div className="mt-6 print:mt-4">
      <div ref={ref} className="overflow-x-auto -mx-px">
        <table
          className="w-full min-w-[700px] border-collapse text-[11px] sm:text-xs print:text-[11px] print:min-w-0"
          style={{ fontSize: '11px' }}
        >
          <thead className="sticky top-0 z-10">
            <tr>
              <th
                colSpan={TABLE_HEADERS.length}
                className="border border-gray-300 dark:border-white/10 bg-white/5 dark:bg-gray-700/50 px-3 py-2 text-center font-semibold text-gray-900 dark:text-white print:bg-gray-100 print:border-gray-700 print:text-black"
              >
                Результаты технического обслуживания огнетушителя
              </th>
            </tr>
            <tr>
              {TABLE_HEADERS.map((h, i) => (
                <th
                  key={i}
                  className="border border-gray-300 dark:border-white/10 bg-white/5 dark:bg-gray-700/50 px-2 py-1.5 text-left font-medium text-gray-800 dark:text-gray-200 whitespace-normal break-words min-w-[100px] print:bg-gray-100 print:border-gray-700 print:text-black"
                  style={{ fontSize: '11px' }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: EMPTY_ROWS_COUNT }).map((_, rowIndex) => (
              <tr key={rowIndex} className="h-[40px] sm:h-[44px] print:h-[48px]">
                {TABLE_HEADERS.map((_, colIndex) => (
                  <td
                    key={colIndex}
                    className="border border-gray-300 dark:border-white/10 px-2 py-1.5 text-gray-900 dark:text-white min-h-[40px] print:border-gray-700 print:text-black"
                  >
                    {'\u00A0'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
