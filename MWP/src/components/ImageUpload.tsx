import { useRef, useState, useCallback } from 'react'
import { Camera, X, Upload } from 'lucide-react'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

interface ImageUploadProps {
  value: File | null
  onChange: (file: File | null) => void
  currentUrl?: string | null
  disabled?: boolean
  label?: string
}

export default function ImageUpload({
  value,
  onChange,
  currentUrl,
  disabled = false,
  label = 'Фото товара',
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = value ? URL.createObjectURL(value) : currentUrl ?? null

  function validate(file: File): string | null {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return 'Допустимые форматы: JPEG, PNG, WebP'
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `Файл слишком большой (макс. 5 МБ, у вас ${(file.size / 1024 / 1024).toFixed(1)} МБ)`
    }
    return null
  }

  function handleFile(file: File) {
    const err = validate(file)
    if (err) {
      setError(err)
      return
    }
    setError(null)
    onChange(file)
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // сбрасываем input чтобы можно было выбрать тот же файл повторно
    e.target.value = ''
  }

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }, [disabled]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  function handleDragLeave() {
    setIsDragging(false)
  }

  function handleRemove(e: React.MouseEvent) {
    e.stopPropagation()
    setError(null)
    onChange(null)
  }

  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          {label}
        </label>
      )}

      {previewUrl ? (
        /* Превью выбранного / текущего изображения */
        <div className="relative rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 group">
          <img
            src={previewUrl}
            alt="preview"
            className="w-full h-48 object-cover"
          />
          {!disabled && (
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="p-2 rounded-full bg-white/90 hover:bg-white text-gray-800 transition-colors"
                title="Заменить фото"
              >
                <Upload className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="p-2 rounded-full bg-white/90 hover:bg-red-50 text-red-600 transition-colors"
                title="Удалить фото"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Drag & drop зона */
        <div
          onClick={() => !disabled && inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={[
            'flex flex-col items-center justify-center gap-2 h-40 rounded-lg border-2 border-dashed transition-colors',
            disabled
              ? 'cursor-not-allowed opacity-60 border-gray-200 dark:border-gray-700'
              : isDragging
              ? 'cursor-pointer border-primary bg-primary/5'
              : 'cursor-pointer border-gray-300 dark:border-gray-600 hover:border-primary hover:bg-primary/5',
          ].join(' ')}
        >
          <Camera className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center px-4">
            {isDragging
              ? 'Отпустите файл'
              : 'Перетащите сюда или нажмите для выбора'}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            JPEG, PNG, WebP · до 5 МБ
          </p>
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        onChange={handleInputChange}
        disabled={disabled}
        className="hidden"
      />
    </div>
  )
}
