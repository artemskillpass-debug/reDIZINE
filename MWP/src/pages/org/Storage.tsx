import { useState, useEffect } from 'react'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import Input from '@/shared/ui/Input'
import { authService } from '@/lib/authService'
import { getDocuments } from '@/shared/api/backendReads'
import {
  uploadDocument,
  deleteDocument,
  getSignedURL,
  deleteStorageObject,
} from '@/lib/storageClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CertificateGeneratorSection } from '@/pages/org/components/CertificateGeneratorSection'

// Категории документов
const DOCUMENT_CATEGORIES = [
  { id: 'удостоверения', name: 'Удостоверения', icon: '🆔', pathKey: 'certificates' },
  { id: 'сертификаты', name: 'Сертификаты', icon: '📜', pathKey: 'certifications' },
  { id: 'тех_паспорт', name: 'Тех паспорт', icon: '📋', pathKey: 'tech_passport' },
] as const

type DocumentCategory = typeof DOCUMENT_CATEGORIES[number]['id']

interface Document {
  id: string
  user_id: string
  category: DocumentCategory
  filename: string
  file_url: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
  updated_at: string
}

export default function OrgAdminStorage() {
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory | null>(null)
  // Подтаб внутри категории "Сертификаты": загруженные документы или генерация
  const [certSubTab, setCertSubTab] = useState<'upload' | 'generate'>('upload')
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Модальное окно загрузки
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  // Загрузка документов
  useEffect(() => {
    if (selectedCategory) {
      loadDocuments(selectedCategory)
    } else {
      setDocuments([])
      setLoading(false)
    }
  }, [selectedCategory])

  async function loadDocuments(category: DocumentCategory) {
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        setError('Пользователь не авторизован')
        return
      }

      const all = await getDocuments({ user_id: user.id })
      const data = (all ?? [])
        .filter((d: any) => d.category === category)
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at ?? 0).getTime() -
            new Date(a.created_at ?? 0).getTime()
        )
      setDocuments(data as Document[])
    } catch (err: any) {
      console.error('Error loading documents:', err)
      setError(err?.message || 'Ошибка при загрузке документов')
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }

  // Обработка выбора файла
  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    // Проверка типа файла
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/msword', // .doc (старый формат)
    ]
    const allowedExtensions = ['.pdf', '.docx', '.doc']

    const isValidType = allowedTypes.includes(file.type) || 
                        allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext))

    if (!isValidType) {
      setUploadError('Разрешены только файлы PDF и Word (.docx, .doc)')
      setSelectedFile(null)
      return
    }

    // Проверка размера (макс 50 МБ)
    const maxSize = 50 * 1024 * 1024 // 50 МБ
    if (file.size > maxSize) {
      setUploadError('Размер файла не должен превышать 50 МБ')
      setSelectedFile(null)
      return
    }

    setSelectedFile(file)
    setUploadError(null)
  }

  // Загрузка файла
  async function handleUpload() {
    if (!selectedFile || !selectedCategory) return

    setUploading(true)
    setUploadError(null)

    try {
      const user = await authService.getCurrentUser()
      if (!user) {
        throw new Error('Пользователь не авторизован')
      }

      await uploadDocument(selectedFile, selectedCategory, user.id)

      setIsUploadModalOpen(false)
      setSelectedFile(null)
      await loadDocuments(selectedCategory)
    } catch (err: any) {
      console.error('Error uploading file:', err)
      setUploadError(err?.message || 'Ошибка при загрузке файла')
    } finally {
      setUploading(false)
    }
  }

  async function handleDownload(doc: Document) {
    try {
      const filePath = doc.file_path || doc.file_url
      let url: string | null = null
      try {
        url = await getSignedURL({ file_path: filePath })
      } catch (signedError) {
        if (doc.file_url) {
          url = doc.file_url
        } else {
          throw signedError
        }
      }
      if (url) {
        const link = window.document.createElement('a')
        link.href = url
        link.download = doc.filename
        link.target = '_blank'
        window.document.body.appendChild(link)
        link.click()
        window.document.body.removeChild(link)
      }
    } catch (err: any) {
      handleApiError(err, 'Ошибка при скачивании файла')
    }
  }

  // Удаление документа
  async function handleDelete(doc: Document) {
    if (!confirm(`Вы уверены, что хотите удалить документ "${doc.filename}"?`)) {
      return
    }

    try {
      const filePath = doc.file_path || doc.file_url.split('/documents/')[1] || doc.file_url

      try {
        await deleteStorageObject(filePath)
      } catch (storageError) {
        console.warn('Error deleting file from storage:', storageError)
      }

      await deleteDocument(doc.id)

      await loadDocuments(selectedCategory!)
    } catch (err: any) {
      handleApiError(err, 'Ошибка при удалении документа')
    }
  }

  // Форматирование размера файла
  function formatFileSize(bytes: number | null): string {
    if (!bytes) return 'Неизвестно'
    if (bytes < 1024) return `${bytes} Б`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
  }

  // Если категория не выбрана, показываем список категорий
  if (!selectedCategory) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
          Хранилище
        </h1>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {DOCUMENT_CATEGORIES.map((category) => (
            <Card
              key={category.id}
              hover
              className="cursor-pointer"
              onClick={() => setSelectedCategory(category.id)}
            >
              <div className="flex flex-col items-center text-center p-6">
                <div className="text-5xl mb-4">{category.icon}</div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                  {category.name}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Нажмите, чтобы просмотреть документы
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  // Если категория выбрана, показываем список документов
  const currentCategory = DOCUMENT_CATEGORIES.find(c => c.id === selectedCategory)
  const isCertificatesCategory = selectedCategory === 'сертификаты'

  return (
    <div className="p-6">
      {/* Заголовок с кнопкой назад */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSelectedCategory(null); setCertSubTab('upload') }}
            className="shrink-0"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="hidden sm:inline">Назад к категориям</span>
            <span className="sm:hidden">Назад</span>
          </Button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white break-words min-w-0">
            {currentCategory?.icon} {currentCategory?.name}
          </h1>
        </div>
        {/* Кнопка загрузки видна только на вкладке "Загруженные" */}
        {(!isCertificatesCategory || certSubTab === 'upload') && (
          <Button
            variant="primary"
            onClick={() => setIsUploadModalOpen(true)}
            className="w-full sm:w-auto self-stretch sm:self-auto"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Загрузить документ
          </Button>
        )}
      </div>

      {/* Подтабы для категории "Сертификаты" */}
      {isCertificatesCategory && (
        <div className="flex gap-2 mb-6 border-b border-gray-200 dark:border-gray-700 pb-0">
          <button
            type="button"
            onClick={() => setCertSubTab('upload')}
            className={`px-5 py-2.5 -mb-px text-sm font-semibold border-b-2 transition-colors ${
              certSubTab === 'upload'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            Загруженные документы
          </button>
          <button
            type="button"
            onClick={() => setCertSubTab('generate')}
            className={`px-5 py-2.5 -mb-px text-sm font-semibold border-b-2 transition-colors ${
              certSubTab === 'generate'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            ✨ Генерация сертификатов
          </button>
        </div>
      )}

      {/* Секция генерации — показываем только в категории "Сертификаты" на нужном подтабе */}
      {isCertificatesCategory && certSubTab === 'generate' ? (
        <Card className="p-6">
          <CertificateGeneratorSection />
        </Card>
      ) : (
        <>
      {/* Список документов */}
      {loading ? (
        <Card>
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-3 text-gray-600 dark:text-gray-400">Загрузка...</span>
          </div>
        </Card>
      ) : error ? (
        <Card>
          <div className="text-center py-12">
            <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
            <Button variant="outline" onClick={() => loadDocuments(selectedCategory)}>
              Попробовать снова
            </Button>
          </div>
        </Card>
      ) : documents.length === 0 ? (
        <Card>
          <div className="text-center py-12">
            <div className="text-5xl mb-4">📁</div>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              В этой категории пока нет документов
            </p>
            <Button variant="primary" onClick={() => setIsUploadModalOpen(true)}>
              Загрузить первый документ
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => (
            <Card key={doc.id} hover>
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="text-2xl">
                      {doc.mime_type?.includes('pdf') ? '📄' : '📝'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                        {doc.filename}
                      </h3>
                      <div className="flex items-center gap-4 mt-1 text-sm text-gray-600 dark:text-gray-400">
                        <span>{formatFileSize(doc.file_size)}</span>
                        <span>•</span>
                        <span>
                          {format(new Date(doc.created_at), 'dd MMMM yyyy, HH:mm', { locale: ru })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(doc)}
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Скачать
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(doc)}
                    className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Удалить
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Модальное окно загрузки */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false)
          setSelectedFile(null)
          setUploadError(null)
        }}
        title="Загрузить документ"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Выберите файл (PDF или Word)
            </label>
            <Input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileSelect}
              className="cursor-pointer"
            />
            {selectedFile && (
              <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="text-2xl">
                    {selectedFile.type?.includes('pdf') ? '📄' : '📝'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
              </div>
            )}
            {uploadError && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">{uploadError}</p>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsUploadModalOpen(false)
              setSelectedFile(null)
              setUploadError(null)
            }}
            disabled={uploading}
          >
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={handleUpload}
            isLoading={uploading}
            disabled={!selectedFile || uploading}
          >
            Загрузить
          </Button>
        </ModalFooter>
      </Modal>
        </>
      )}
    </div>
  )
}
