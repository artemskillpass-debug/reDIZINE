/**
 * Ссылки на обучающие/нормативные видео и приказы для страниц журналов.
 * Меняй youtubeUrl, title, description, orderTitle и orderLink здесь.
 */

export type JournalHelpVideoDomain = 'fire' | 'labor' | 'antiterror'

export type JournalHelpVideoEntry = {
  title: string
  description: string | null
  youtubeUrl: string
  /** Текст приказа (отображается справа от видео) */
  orderTitle: string
  /** Ссылка на приказ (adilet или иной источник) */
  orderLink: string
}

/** Видео и приказы по категориям: ПБ, ОТ, АТЗ */
export const JOURNAL_HELP_VIDEOS: Record<JournalHelpVideoDomain, JournalHelpVideoEntry> = {
  fire: {
    title: 'Приказ №276: пожарная безопасность',
    description: 'Краткий обзор требований по обучению и инструктажам по пожарной безопасности.',
    youtubeUrl: 'https://www.youtube.com/watch?v=7VTfsBLAeCY',
    orderTitle: 'Приказ МВД РК от 16.09.2015 № 777 «Об утверждении Правил обучения работников организаций и населения мерам пожарной безопасности…»',
    orderLink: 'https://adilet.zan.kz/rus/docs/V1400009510',
  },
  labor: {
    title: 'Охрана труда: инструктажи и учёт',
    description: 'Обучение и нормативная база по инструктажам по охране труда.',
    youtubeUrl: 'https://www.youtube.com/watch?v=FH9-jSgEfkQ',
    orderTitle: 'Приказ МЗСР РК от 25.12.2015 № 1019 «Об утверждении Правил и сроков проведения обучения, инструктирования и проверок знаний по вопросам безопасности и охраны труда…»',
    orderLink: 'https://adilet.zan.kz/rus/docs/V1500012665',
  },
  antiterror: {
    title: 'Антитеррористическая защищённость',
    description: 'Обучение и нормативная база по антитеррористической подготовке.',
    youtubeUrl: '', // замени на нужную ссылку
    orderTitle: 'Приказ Министра образования и науки РК №117 от 30.03.2022 «Об утверждении инструкции по организации антитеррористической защиты объектов образования»',
    orderLink: 'https://adilet.zan.kz/rus/docs/V2200027414',
  },
}

export function getJournalHelpVideo(domain: JournalHelpVideoDomain | string): JournalHelpVideoEntry | null {
  if (domain !== 'fire' && domain !== 'labor' && domain !== 'antiterror') return null
  const entry = JOURNAL_HELP_VIDEOS[domain]
  if (!entry) return null
  if (!entry.youtubeUrl?.trim() && !entry.orderLink?.trim()) return null
  return entry
}
