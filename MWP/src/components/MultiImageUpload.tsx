import { useRef, useState, useCallback } from 'react'
import { Camera, X, Plus } from 'lucide-react'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const MAX_IMAGES = 10

interface MultiImageUploadProps {
  /** Новые файлы, ещё не загруженные на сервер */
  newFiles: File[]
  onNewFilesChange: (files: File[]) => void
  /** Уже сохранённые URL (существующие на сервере) */
  existingUrls: string[]
  onExistingUrlsChange: (urls: string[]) => void
  disabled?: boolean
  label?: string
}

export default function MultiImageUpload({
  newFiles,
  onNewFilesChange,
  existingUrls,
  onExistingUrlsChange,
  disabled = false,
  label = 'Фото товара',
}: MultiImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const totalCount = existingUrls.length + newFiles.length
  const canAddMore = totalCount < MAX_IMAGES

  function validate(file: File): string | null {
    if (!ACCEPTED_TYPES.includes(file.type)) return 'Допустимые форматы: JPEG, PNG, WebP'
    if (file.size > MAX_SIZE_BYTES)
      return `Файл слишком большой (макс. 5 МБ, у вас ${(file.size / 1024 / 1024).toFixed(1)} МБ)`
    return null
  }

  function addFiles(incoming: FileList | File[]) {
    const arr = Array.from(incoming)
    const remaining = MAX_IMAGES - totalCount
    const toAdd: File[] = []

    for (const file of arr.slice(0, remaining)) {
      const err = validate(file)
      if (err) {
        setError(err)
        return
      }
      toAdd.push(file)
    }

    setError(null)
    onNewFilesChange([...newFiles, ...toAdd])
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) addFiles(e.target.files)
    e.target.value = ''
  }

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setIsDragging(false)
      if (disabled || !canAddMore) return
      if (e.dataTransfer.files) addFiles(e.dataTransfer.files)
    },
    [disabled, canAddMore, newFiles, totalCount], // eslint-disable-line react-hooks/exhaustive-deps
  )

  function removeExisting(url: string) {
    onExistingUrlsChange(existingUrls.filter((u) => u !== url))
  }

  function removeNew(index: number) {
    onNewFilesChange(newFiles.filter((_, i) => i !== index))
  }

  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          {label}
          <span className="ml-1 text-xs font-normal text-gray-400 dark:text-gray-500">
            ({totalCount}/{MAX_IMAGES})
          </span>
        </label>
      )}

      <div className="grid grid-cols-3 gap-2">
        {/* Существующие сохранённые фото */}
        {existingUrls.map((url) => (
          <div key={url} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
            <img src={url} alt="" className="w-full h-full object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => removeExisting(url)}
                className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                title="Удалить фото"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}

        {/* Новые выбранные файлы (ещё не загружены) */}
        {newFiles.map((file, i) => {
          const preview = URL.createObjectURL(file)
          return (
            <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border-2 border-primary/40 border-dashed">
              <img src={preview} alt="" className="w-full h-full object-cover" />
              <div className="absolute top-1 left-1 text-[10px] font-medium bg-primary text-white rounded px-1">
                Новое
              </div>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeNew(i)}
                  className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                  title="Убрать"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )
        })}

        {/* Кнопка добавить — drag & drop зона */}
        {canAddMore && !disabled && (
          <div
            onClick={() => inputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            className={[
              'aspect-square flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed transition-colors cursor-pointer',
              isDragging
                ? 'border-primary bg-primary/10'
                : 'border-gray-300 dark:border-gray-600 hover:border-primary hover:bg-primary/5',
            ].join(' ')}
          >
            {totalCount === 0 ? (
              <>
                <Camera className="w-7 h-7 text-gray-400 dark:text-gray-500" />
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center leading-tight px-1">
                  {isDragging ? 'Отпустите' : 'Перетащите сюда или нажмите'}
                </p>
                <p className="text-[10px] text-gray-400">JPEG, PNG, WebP · до 5 МБ</p>
              </>
            ) : (
              <>
                <Plus className="w-6 h-6 text-gray-400 dark:text-gray-500" />
                <p className="text-xs text-gray-500 dark:text-gray-400">Добавить фото</p>
              </>
            )}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        multiple
        onChange={handleInputChange}
        disabled={disabled}
        className="hidden"
      />
    </div>
  )
}
