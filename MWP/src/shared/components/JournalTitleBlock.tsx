/**
 * Титульный блок журнала в стиле приказных форм.
 * Используется на страницах: ПБ, ОТ (вводный, на рабочем месте), АТЗ.
 * Для печати вызывается getJournalTitlePrintHTML() — возвращает HTML-строку для вставки в окно печати.
 */

export type JournalTitleVariant = 'fire' | 'labor_unified' | 'labor_incidents' | 'labor_intro' | 'labor_workplace' | 'atz'

export type JournalTitleBlockProps = {
  variant: JournalTitleVariant
  /** Период (фильтр) — для подстановки в даты ведения журнала при наличии */
  dateFrom?: string
  dateTo?: string
  /** Только АТЗ: даты начала/окончания ведения журнала (ручной ввод org-admin) */
  journalDateStart?: string
  journalDateEnd?: string
  onJournalDateStartChange?: (value: string) => void
  onJournalDateEndChange?: (value: string) => void
  /** Наименование организации (ОТ intro/workplace, АТЗ, labor_incidents) */
  organizationName?: string | null
  /** Для labor_incidents: колбэк редактирования названия организации */
  onOrganizationNameChange?: (value: string) => void
  /** Режим печати: не показывать инпуты, только текст */
  forPrint?: boolean
  className?: string
}

function formatDateForTitle(dateStr: string | undefined): string {
  if (!dateStr) return '___'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '___'
  const day = d.getDate()
  const month = d.toLocaleDateString('ru-RU', { month: 'long' })
  const year = d.getFullYear()
  return `"${day}" ${month} ${year} г.`
}

export function JournalTitleBlock({
  variant,
  dateFrom,
  dateTo,
  journalDateStart,
  journalDateEnd,
  onJournalDateStartChange,
  onJournalDateEndChange,
  organizationName,
  onOrganizationNameChange,
  forPrint = false,
  className = '',
}: JournalTitleBlockProps) {
  const baseClass = 'journal-title-block text-gray-900 dark:text-white'
  const lineClass = 'text-base mt-1.5'
  const lineClassSmall = 'text-sm mt-1 text-gray-500 dark:text-gray-400'
  const underlineClass = 'border-b border-gray-800 dark:border-gray-300 min-w-[200px] inline-block'
  const inputClass = 'border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 bg-white dark:bg-gray-800 text-base'

  if (variant === 'fire') {
    const startText = journalDateStart ? formatDateForTitle(journalDateStart) : (dateFrom ? formatDateForTitle(dateFrom) : '"___" _____ 20__ г.')
    const endText = journalDateEnd ? formatDateForTitle(journalDateEnd) : (dateTo ? formatDateForTitle(dateTo) : '"___" _____ 20__ г.')
    const showDateInputs = !forPrint && (onJournalDateStartChange || onJournalDateEndChange)
    return (
      <div className={`${baseClass} ${className}`}>
        <div className="text-2xl font-bold leading-tight">
          Журнал<br />
          учета проведения инструктажей по пожарной безопасности
        </div>
        {showDateInputs ? (
          <>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Дата начала ведения журнала</span>
              <input type="date" value={journalDateStart || ''} onChange={(e) => onJournalDateStartChange?.(e.target.value)} className={inputClass} />
            </div>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Дата окончания ведения журнала</span>
              <input type="date" value={journalDateEnd || ''} onChange={(e) => onJournalDateEndChange?.(e.target.value)} className={inputClass} />
            </div>
          </>
        ) : (
          <>
            <div className={lineClass}>Дата начала ведения журнала {startText}</div>
            <div className={lineClass}>Дата окончания ведения журнала {endText}</div>
          </>
        )}
      </div>
    )
  }

  if (variant === 'labor_unified') {
    const startText = journalDateStart ? formatDateForTitle(journalDateStart) : (dateFrom ? formatDateForTitle(dateFrom) : '"___" _____ 20__ г.')
    const endText = journalDateEnd ? formatDateForTitle(journalDateEnd) : (dateTo ? formatDateForTitle(dateTo) : '"___" _____ 20__ г.')
    const showDateInputs = !forPrint && (onJournalDateStartChange || onJournalDateEndChange)
    return (
      <div className={`${baseClass} ${className}`}>
        <div className="text-2xl font-bold leading-tight">
          Журнал<br />
          учета проведения инструктажей по охране труда
        </div>
        {showDateInputs ? (
          <>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Дата начала ведения журнала</span>
              <input type="date" value={journalDateStart || ''} onChange={(e) => onJournalDateStartChange?.(e.target.value)} className={inputClass} />
            </div>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Дата окончания ведения журнала</span>
              <input type="date" value={journalDateEnd || ''} onChange={(e) => onJournalDateEndChange?.(e.target.value)} className={inputClass} />
            </div>
          </>
        ) : (
          <>
            <div className={lineClass}>Дата начала ведения журнала {startText}</div>
            <div className={lineClass}>Дата окончания ведения журнала {endText}</div>
          </>
        )}
      </div>
    )
  }

  if (variant === 'labor_incidents') {
    const orgDisplay = organizationName?.trim() ?? ''
    return (
      <div className={`${baseClass} ${className}`}>
        <div className="text-2xl font-bold leading-tight mb-1">
          Журнал<br />
          регистрации несчастных случаев, связанных с трудовой<br />
          деятельностью и иных повреждений здоровья на<br />
          производстве
        </div>
        <div className={`${lineClass} mt-2`}>
          {!forPrint && onOrganizationNameChange ? (
            <input
              type="text"
              value={orgDisplay}
              onChange={(e) => onOrganizationNameChange(e.target.value)}
              placeholder="Наименование организации"
              className={`${underlineClass} bg-transparent border-0 border-b rounded-none px-0 py-0.5 w-full max-w-md`}
              aria-label="Наименование организации"
            />
          ) : (
            <span className={underlineClass}>{orgDisplay || ' '}</span>
          )}
        </div>
        <div className={lineClassSmall}>(наименование организации)</div>
      </div>
    )
  }

  if (variant === 'labor_intro') {
    const orgDisplay = organizationName?.trim() || ''
    const startText = journalDateStart ? formatDateForTitle(journalDateStart) : '_______________ г.'
    const endText = journalDateEnd ? formatDateForTitle(journalDateEnd) : '_______________ г.'
    const showDateInputs = !forPrint && (onJournalDateStartChange || onJournalDateEndChange)
    return (
      <div className={`${baseClass} ${className}`}>
        <div className="text-2xl font-bold leading-tight uppercase">
          Журнал
        </div>
        <div className={`${lineClass} font-normal normal-case`}>
          регистрации вводного инструктажа
        </div>
        <div className={`${lineClass}`}>
          <span className={`${underlineClass} min-w-[320px] block`}>{orgDisplay || ' '}</span>
        </div>
        <div className={lineClassSmall}>
          (организация, предприятие, учебное заведение)
        </div>
        <div className={`${lineClass} mt-3`}>Обложка</div>
        {showDateInputs ? (
          <>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Начат</span>
              <input type="date" value={journalDateStart || ''} onChange={(e) => onJournalDateStartChange?.(e.target.value)} className={inputClass} />
              <span>г.</span>
            </div>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Окончен</span>
              <input type="date" value={journalDateEnd || ''} onChange={(e) => onJournalDateEndChange?.(e.target.value)} className={inputClass} />
              <span>г.</span>
            </div>
          </>
        ) : (
          <>
            <div className={lineClass}>Начат {startText}</div>
            <div className={lineClass}>Окончен {endText}</div>
          </>
        )}
        <div className={`${lineClass} mt-2`}>Содержание:</div>
      </div>
    )
  }

  if (variant === 'labor_workplace') {
    const orgDisplay = organizationName?.trim() || ''
    const startText = journalDateStart ? formatDateForTitle(journalDateStart) : '______________ 20____ года'
    const endText = journalDateEnd ? formatDateForTitle(journalDateEnd) : '____________ 20____ года'
    const showDateInputs = !forPrint && (onJournalDateStartChange || onJournalDateEndChange)
    return (
      <div className={`${baseClass} ${className}`}>
        <div className="text-2xl font-bold leading-tight">
          Журнал регистрации инструктажа по безопасности и охране труда на рабочем месте
        </div>
        <div className={`${lineClass} flex items-baseline gap-2 flex-wrap`}>
          <span>Обложка</span>
          <span className={underlineClass}>{orgDisplay || ' '}</span>
          <span className={lineClassSmall}>организация, предприятие</span>
        </div>
        {showDateInputs ? (
          <>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Начат</span>
              <input type="date" value={journalDateStart || ''} onChange={(e) => onJournalDateStartChange?.(e.target.value)} className={inputClass} />
              <span>года</span>
            </div>
            <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
              <span>Окончен</span>
              <input type="date" value={journalDateEnd || ''} onChange={(e) => onJournalDateEndChange?.(e.target.value)} className={inputClass} />
              <span>года</span>
            </div>
          </>
        ) : (
          <>
            <div className={lineClass}>Начат {startText}</div>
            <div className={lineClass}>Окончен {endText}</div>
          </>
        )}
      </div>
    )
  }

  // atz
  const startText = journalDateStart ? formatDateForTitle(journalDateStart) : '"___" _____ 20__ г.'
  const endText = journalDateEnd ? formatDateForTitle(journalDateEnd) : '"___" _____ 20__ г.'
  const orgDisplay = organizationName?.trim() || ''

  return (
    <div className={`${baseClass} ${className}`}>
      <div className="text-2xl font-bold leading-tight">
        Журнал учета учебных мероприятий по антитеррористической подготовке
      </div>
      <div className={`${lineClass} text-gray-600 dark:text-gray-400`}>(титульный лист)</div>
      <div className={`${lineClass} mt-2`}>
        <span className={underlineClass}>{orgDisplay || ' '}</span>
      </div>
      <div className={lineClassSmall}>(наименование организации)</div>
      <div className={`${lineClass} mt-2 font-medium`}>
        Журнал учета проведения учебных мероприятий по антитеррористической подготовке
      </div>
      {!forPrint && (onJournalDateStartChange || onJournalDateEndChange) ? (
        <>
          <div className={`${lineClass} mt-2 flex flex-wrap items-center gap-2`}>
            <span>Дата начала ведения журнала</span>
            <input type="date" value={journalDateStart || ''} onChange={(e) => onJournalDateStartChange?.(e.target.value)} className={inputClass} />
          </div>
          <div className={`${lineClass} flex flex-wrap items-center gap-2`}>
            <span>Дата окончания ведения журнала</span>
            <input type="date" value={journalDateEnd || ''} onChange={(e) => onJournalDateEndChange?.(e.target.value)} className={inputClass} />
          </div>
        </>
      ) : (
        <>
          <div className={lineClass}>Дата начала ведения журнала {startText}</div>
          <div className={lineClass}>Дата окончания ведения журнала {endText}</div>
        </>
      )}
    </div>
  )
}

/** Возвращает HTML-строку титульного блока для вставки в окно печати (без React). */
export function getJournalTitlePrintHTML(
  variant: JournalTitleVariant,
  options: {
    dateFrom?: string
    dateTo?: string
    journalDateStart?: string
    journalDateEnd?: string
    organizationName?: string | null
  }
): string {
  if (variant === 'fire') {
    const start = options.journalDateStart ? formatDateForTitle(options.journalDateStart) : (options.dateFrom ? formatDateForTitle(options.dateFrom) : '"___" _____ 20__ г.')
    const end = options.journalDateEnd ? formatDateForTitle(options.journalDateEnd) : (options.dateTo ? formatDateForTitle(options.dateTo) : '"___" _____ 20__ г.')
    return `
      <div class="journal-title-print" style="margin-bottom: 16px;">
        <div style="font-size: 20px; font-weight: bold; line-height: 1.3;">Журнал<br/>учета проведения инструктажей по пожарной безопасности</div>
        <div style="font-size: 15px; margin-top: 10px;">Дата начала ведения журнала ${start}</div>
        <div style="font-size: 15px;">Дата окончания ведения журнала ${end}</div>
      </div>`
  }

  if (variant === 'labor_unified') {
    const start = options.journalDateStart ? formatDateForTitle(options.journalDateStart) : (options.dateFrom ? formatDateForTitle(options.dateFrom) : '"___" _____ 20__ г.')
    const end = options.journalDateEnd ? formatDateForTitle(options.journalDateEnd) : (options.dateTo ? formatDateForTitle(options.dateTo) : '"___" _____ 20__ г.')
    return `
      <div class="journal-title-print" style="margin-bottom: 16px;">
        <div style="font-size: 20px; font-weight: bold; line-height: 1.3;">Журнал<br/>учета проведения инструктажей по охране труда</div>
        <div style="font-size: 15px; margin-top: 10px;">Дата начала ведения журнала ${start}</div>
        <div style="font-size: 15px;">Дата окончания ведения журнала ${end}</div>
      </div>`
  }

  if (variant === 'labor_incidents') {
    const org = (options.organizationName || '').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') || '&nbsp;'
    return `
      <div class="journal-title-print" style="margin-bottom: 16px;">
        <div style="font-size: 18px; font-weight: bold; line-height: 1.35;">Журнал<br/>регистрации несчастных случаев, связанных с трудовой<br/>деятельностью и иных повреждений здоровья на<br/>производстве _______________________________</div>
        <div style="border-bottom: 1px solid #333; min-width: 240px; margin-top: 8px; font-size: 15px;">${org}</div>
        <div style="font-size: 13px; color: #666; margin-top: 4px;">(наименование организации)</div>
      </div>`
  }

  if (variant === 'labor_intro') {
    const org = (options.organizationName || '').trim() || '&nbsp;'
    const start = options.journalDateStart ? formatDateForTitle(options.journalDateStart) : '_______________ г.'
    const end = options.journalDateEnd ? formatDateForTitle(options.journalDateEnd) : '_______________ г.'
    return `
      <div class="journal-title-print" style="margin-bottom: 16px;">
        <div style="font-size: 20px; font-weight: bold; line-height: 1.3;">ЖУРНАЛ</div>
        <div style="font-size: 15px; margin-top: 6px;">регистрации вводного инструктажа</div>
        <div style="border-bottom: 1px solid #333; min-width: 320px; margin-top: 6px; font-size: 15px;">${org}</div>
        <div style="font-size: 13px; color: #666; margin-top: 4px;">(организация, предприятие, учебное заведение)</div>
        <div style="font-size: 15px; margin-top: 14px;">Обложка</div>
        <div style="font-size: 15px;">Начат ${start}</div>
        <div style="font-size: 15px;">Окончен ${end}</div>
        <div style="font-size: 15px; margin-top: 10px;">Содержание:</div>
      </div>`
  }

  if (variant === 'labor_workplace') {
    const org = (options.organizationName || '').trim() || '&nbsp;'
    const start = options.journalDateStart ? formatDateForTitle(options.journalDateStart) : '______________ 20____ года'
    const end = options.journalDateEnd ? formatDateForTitle(options.journalDateEnd) : '____________ 20____ года'
    return `
      <div class="journal-title-print" style="margin-bottom: 16px;">
        <div style="font-size: 20px; font-weight: bold; line-height: 1.3;">Журнал регистрации инструктажа по безопасности и охране труда на рабочем месте</div>
        <div style="font-size: 15px; margin-top: 10px;">Обложка <span style="border-bottom: 1px solid #333; min-width: 200px;">${org}</span> организация, предприятие</div>
        <div style="font-size: 15px;">Начат ${start}</div>
        <div style="font-size: 15px;">Окончен ${end}</div>
      </div>`
  }

  // atz
  const start = options.journalDateStart ? formatDateForTitle(options.journalDateStart) : '"___" _____ 20__ г.'
  const end = options.journalDateEnd ? formatDateForTitle(options.journalDateEnd) : '"___" _____ 20__ г.'
  const org = (options.organizationName || '').trim() || '&nbsp;'
  return `
    <div class="journal-title-print" style="margin-bottom: 16px;">
      <div style="font-size: 16px; font-weight: bold; line-height: 1.3;">Журнал учета учебных мероприятий по антитеррористической подготовке</div>
      <div style="font-size: 12px; color: #666;">(титульный лист)</div>
      <div style="margin-top: 8px; border-bottom: 1px solid #333; min-width: 200px;">${org}</div>
      <div style="font-size: 11px; color: #666;">(наименование организации)</div>
      <div style="font-size: 14px; font-weight: 500; margin-top: 8px;">Журнал учета проведения учебных мероприятий по антитеррористической подготовке</div>
      <div style="font-size: 12px; margin-top: 8px;">Дата начала ведения журнала ${start}</div>
      <div style="font-size: 12px;">Дата окончания ведения журнала ${end}</div>
    </div>`
}
