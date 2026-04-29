type BackupCodesProps = {
  codes: string[]
  onCopyAll?: () => void
}

export function BackupCodes({ codes, onCopyAll }: BackupCodesProps) {
  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-600 p-4">
      <p className="text-sm text-amber-900 dark:text-amber-200 font-medium mb-3">
        Сохраните эти коды в надёжном месте. Они показываются только один раз.
      </p>
      <div className="grid grid-cols-2 gap-2 font-mono text-sm">
        {codes.map((c, i) => (
          <div
            key={`${i}-${c}`}
            className="px-2 py-1.5 rounded bg-amber-100/80 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 text-center"
          >
            {c}
          </div>
        ))}
      </div>
      {onCopyAll && (
        <button
          type="button"
          onClick={onCopyAll}
          className="mt-3 w-full py-2 rounded-lg text-sm font-medium bg-amber-200 hover:bg-amber-300 dark:bg-amber-800 dark:hover:bg-amber-700 text-amber-950 dark:text-amber-50 transition-colors"
        >
          Скопировать все
        </button>
      )}
    </div>
  )
}
