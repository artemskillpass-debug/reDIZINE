import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  TextWrappingType,
} from 'docx'
import { saveAs } from 'file-saver'
import type { InvoiceData, InvoiceItem } from '../types'

type AlignmentTypeValue = (typeof AlignmentType)[keyof typeof AlignmentType]

const SUPPLIER = {
  beneficiary: 'ТОО «AKE Group»',
  bin: '181240015736',
  iik: 'KZ86722S000001838190',
  kbe: '17',
  bank: 'АО "Kaspi Bank"',
  bik: 'CASPKZKA',
  paymentPurposeCode: '859',
  address: '050000, ГОРОД АЛМАТЫ, БОСТАНДЫКСКИЙ РАЙОН, УЛ. БАЙЗАКОВА, Д. 280, 2',
}

const WARNING_TEXT =
  'Внимание! Оплата данного счета означает согласие с условиями поставки товара. ' +
  'Уведомление об оплате обязательно, в противном случае не гарантируется наличие товара на складе. ' +
  'Товар отпускается по факту прихода денег на р/с Поставщика, самовывозом, при наличии доверенности и документов удостоверяющих личность.'

function formatKzt(n: number) {
  return n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function pluralRu(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 14) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

function capitalize(s: string) {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s
}

// Константы для печати
const STAMP_SIZE_PX = 180
const STAMP_CANVAS_SIZE = 336
const STAMP_X = 3500000
const STAMP_Y = -800000

async function resampleStampImage(imageUrl: string, outputSize: number): Promise<Uint8Array> {
  const response = await fetch(imageUrl)
  const blob = await response.blob()
  const imgUrl = URL.createObjectURL(blob)

  const img = new Image()
  img.src = imgUrl
  await new Promise<void>((resolve, reject) => {
    img.onload = () => {
      URL.revokeObjectURL(imgUrl)
      resolve()
    }
    img.onerror = reject
  })

  const canvas = document.createElement('canvas')
  canvas.width = outputSize
  canvas.height = outputSize
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get canvas context')

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, outputSize, outputSize)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to create blob'))
          return
        }
        blob.arrayBuffer().then((arrayBuffer) => {
          resolve(new Uint8Array(arrayBuffer))
        })
      },
      'image/png',
      1.0
    )
  })
}

function numberToWordsRuTenge(amount: number) {
  const tenge = Math.floor(amount)
  const tiyn = Math.round((amount - tenge) * 100)
  const words = numToWordsRu(tenge)
  const tiynStr = String(tiyn).padStart(2, '0')
  return `${capitalize(words)} тенге ${tiynStr} тиын`
}

function numToWordsRu(n: number): string {
  if (n === 0) return 'ноль'

  const unitsM = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять']
  const unitsF = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять']
  const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать']
  const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто']
  const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот']

  const triadToWords = (num: number, female: boolean) => {
    const h = Math.floor(num / 100)
    const t = Math.floor((num % 100) / 10)
    const u = num % 10
    const res: string[] = []
    if (h) res.push(hundreds[h])
    if (t === 1) {
      res.push(teens[u])
    } else {
      if (t) res.push(tens[t])
      if (u) res.push((female ? unitsF : unitsM)[u])
    }
    return res.join(' ')
  }

  const parts: string[] = []
  const billions = Math.floor(n / 1_000_000_000)
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1000)
  const rest = n % 1000

  if (billions) {
    parts.push(triadToWords(billions, false))
    parts.push(pluralRu(billions, 'миллиард', 'миллиарда', 'миллиардов'))
  }
  if (millions) {
    parts.push(triadToWords(millions, false))
    parts.push(pluralRu(millions, 'миллион', 'миллиона', 'миллионов'))
  }
  if (thousands) {
    parts.push(triadToWords(thousands, true))
    parts.push(pluralRu(thousands, 'тысяча', 'тысячи', 'тысяч'))
  }
  if (rest) parts.push(triadToWords(rest, false))

  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

function p(
  text: string,
  opts?: { bold?: boolean; size?: number; alignment?: AlignmentTypeValue; spacingAfter?: number; spacingBefore?: number }
) {
  return new Paragraph({
    alignment: opts?.alignment,
    spacing: { before: opts?.spacingBefore ?? 0, after: opts?.spacingAfter ?? 120 },
    children: [new TextRun({ text, bold: opts?.bold, size: opts?.size })],
  })
}

function tableBorders() {
  return {
    top: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    left: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    right: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    insideVertical: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
  }
}

function cell(
  text: string,
  opts?: { bold?: boolean; align?: AlignmentTypeValue; shading?: boolean; widthPct?: number }
) {
  return new TableCell({
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts?.shading
      ? { type: ShadingType.CLEAR, fill: 'EDEDED', color: 'auto' }
      : undefined,
    children: [
      new Paragraph({
        alignment: opts?.align,
        children: [new TextRun({ text, bold: opts?.bold })],
      }),
    ],
  })
}

export async function generateInvoiceDocx(inv: InvoiceData) {
  const items: InvoiceItem[] =
    inv.items && inv.items.length > 0
      ? inv.items
      : (inv as any).courseName && (inv as any).pricePerEmployee !== undefined && (inv as any).employeesCount !== undefined
        ? [
            {
              courseName: (inv as any).courseName,
              courseCategory: (inv as any).courseCategory ?? null,
              pricePerEmployee: (inv as any).pricePerEmployee,
              employeesCount: (inv as any).employeesCount,
              paymentType: 'employee',
              totalAmount: inv.totalAmount,
            },
          ]
        : []

  const total = inv.totalAmount

  const stampBuffer = await resampleStampImage('/stamp.png', STAMP_CANVAS_SIZE)

  const paymentOrderTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders(),
    rows: [
      new TableRow({
        children: [
          cell('Бенефициар', { bold: true, shading: true, widthPct: 55 }),
          cell('ИИК', { bold: true, shading: true, widthPct: 25, align: AlignmentType.CENTER }),
          cell('Кбе', { bold: true, shading: true, widthPct: 20, align: AlignmentType.CENTER }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [
              p(SUPPLIER.beneficiary, { bold: true, spacingAfter: 80 }),
              p(`БИН ${SUPPLIER.bin}`, { spacingAfter: 0 }),
            ],
          }),
          new TableCell({
            children: [p(SUPPLIER.iik, { bold: true, alignment: AlignmentType.CENTER, spacingAfter: 0 })],
          }),
          new TableCell({
            children: [p(SUPPLIER.kbe, { bold: true, alignment: AlignmentType.CENTER, spacingAfter: 0 })],
          }),
        ],
      }),
      new TableRow({
        children: [
          cell('Банк бенефициара', { bold: true, shading: true, widthPct: 55 }),
          cell('БИК', { bold: true, shading: true, widthPct: 25, align: AlignmentType.CENTER }),
          cell('Код назначения платежа', { bold: true, shading: true, widthPct: 20, align: AlignmentType.CENTER }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ children: [p(SUPPLIER.bank, { spacingAfter: 0 })] }),
          new TableCell({ children: [p(SUPPLIER.bik, { bold: true, alignment: AlignmentType.CENTER, spacingAfter: 0 })] }),
          new TableCell({ children: [p(SUPPLIER.paymentPurposeCode, { bold: true, alignment: AlignmentType.CENTER, spacingAfter: 0 })] }),
        ],
      }),
    ],
  })

  const itemsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders(),
    rows: [
      new TableRow({
        children: [
          cell('№', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 6 }),
          cell('Код', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 10 }),
          cell('Наименование', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 44 }),
          cell('Кол-во', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 10 }),
          cell('Ед.', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 10 }),
          cell('Цена', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 10 }),
          cell('Сумма', { bold: true, shading: true, align: AlignmentType.CENTER, widthPct: 10 }),
        ],
      }),
      ...items.map((item, idx) => {
        const name = item.courseName
        const qty = item.employeesCount ?? 1
        const unit = 'Услуга'
        const price = item.pricePerEmployee
        const sum = item.totalAmount

        return new TableRow({
          children: [
            cell(String(idx + 1), { align: AlignmentType.CENTER }),
            cell('', { align: AlignmentType.CENTER }),
            new TableCell({
              children: [
                p(name, { spacingAfter: 60 }),
                item.courseCategory
                  ? new Paragraph({
                      spacing: { after: 0 },
                      children: [new TextRun({ text: item.courseCategory, size: 20 })],
                    })
                  : p('', { spacingAfter: 0 }),
              ],
            }),
            cell(String(qty), { align: AlignmentType.CENTER }),
            cell(unit, { align: AlignmentType.CENTER }),
            new TableCell({
              children: [p(formatKzt(price), { alignment: AlignmentType.RIGHT, spacingAfter: 0 })],
            }),
            new TableCell({
              children: [p(formatKzt(sum), { alignment: AlignmentType.RIGHT, spacingAfter: 0 })],
            }),
          ],
        })
      }),
    ],
  })

  const itemsCount = items.length

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [new TextRun({ text: WARNING_TEXT, size: 18 })],
          }),

          p('Образец платежного поручения', { bold: true, size: 28, spacingAfter: 180 }),
          paymentOrderTable,

          new Paragraph({ children: [new TextRun({ text: '', size: 24 })], spacing: { after: 240 } }),

          p(`Счет на оплату № ${inv.invoiceNumber} от ${inv.invoiceDate}`, { bold: true, size: 32, spacingAfter: 240 }),

          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Поставщик: БИН/ИИН ${SUPPLIER.bin}, ${SUPPLIER.beneficiary}, ${SUPPLIER.address}`,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Покупатель: БИН/ИИН ${inv.bin || ''}, ${inv.companyName || ''}, ${inv.legalAddress || ''}`,
              }),
            ],
          }),
          new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: 'Договор:' })] }),

          itemsTable,

          new Paragraph({ children: [new TextRun({ text: '', size: 24 })], spacing: { after: 120 } }),

          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 60 },
            children: [new TextRun({ text: 'Итого: ', bold: true }), new TextRun({ text: `${formatKzt(total)} тенге` })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 240 },
            children: [
              new TextRun({ text: 'Итого к оплате: ', bold: true }),
              new TextRun({ text: `${formatKzt(total)} тенге`, bold: true }),
            ],
          }),

          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Всего наименований ${capitalize(pluralRu(itemsCount, 'одно', 'два', 'много'))} , на сумму ${formatKzt(total)} тенге`,
              }),
            ],
          }),
          p('Всего к оплате: (сумма прописью)', { bold: true, spacingAfter: 240 }),
          p(numberToWordsRuTenge(total), { spacingAfter: 240 }),

          new Paragraph({
            spacing: { after: 0 },
            children: [
              new TextRun({
                text: 'Исполнитель  ________________________________________/___________________/',
              }),
            ],
          }),

          // ─── Изменённая печать ─────────────────────────────────────────────
          new Paragraph({
            children: [
              new ImageRun({
                data: stampBuffer,
                transformation: {
                  width: Math.round(STAMP_SIZE_PX * 1.13),
                  height: STAMP_SIZE_PX,
                },
                type: 'png',
                floating: {
                  horizontalPosition: {
                    relative: 'margin',
                    offset: STAMP_X,
                  },
                  verticalPosition: {
                    relative: 'paragraph',
                    offset: STAMP_Y,
                  },
                  wrap: {
                    type: TextWrappingType.NONE,
                  },
                  allowOverlap: true,
                },
              }),
            ],
          }),
          // ────────────────────────────────────────────────────────────────────
        ],
      },
    ],
  })

  // ✅ FIX: корректный MIME-type для DOCX (важно для Windows)
  const originalBlob = await Packer.toBlob(doc)
  const arrayBuffer = await originalBlob.arrayBuffer()
  const docxBlob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })

  // ✅ FIX: безопасное имя файла (без слэшей/точек) + гарантируем .docx
  const safeInvoiceNumber = String(inv.invoiceNumber ?? '')
    .trim()
    .replace(/[./\\]/g, '_')
    .replace(/\s+/g, '_')

  const baseFileName = `invoice-${safeInvoiceNumber || 'no-number'}`
  const fileName = baseFileName.toLowerCase().endsWith('.docx') ? baseFileName : `${baseFileName}.docx`

  saveAs(docxBlob, fileName)
}
