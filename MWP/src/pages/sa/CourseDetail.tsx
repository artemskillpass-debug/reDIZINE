import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Card from '@/shared/ui/Card'
import Button from '@/shared/ui/Button'
import Input from '@/shared/ui/Input'
import Badge from '@/shared/ui/Badge'
import Modal, { ModalFooter } from '@/shared/ui/Modal'
import { extractYouTubeId, toYouTubeEmbedUrl, isYouTubeUrl } from '@/shared/utils/youtube'
import {
  getCoursesList,
  getCourseSections,
  getCourseVideos,
  getTestsList,
  getCourseSectionMaterials,
} from '@/shared/api/backendReads'
import { apiClient } from '@/lib/apiClient'
import {
  uploadCourseSectionMaterial,
  getCourseSectionMaterialDownloadURL,
  deleteCourseSectionMaterial,
} from '@/lib/storageClient'
import { handleApiError } from '@/lib/handleNotImplemented'
import { notify } from '@/lib/notify'

type Course = {
  id: string
  title: string
  category: string | null
  description: string | null
  status: 'published' | 'draft'
  created_at: string
  lessons_count?: number
  duration_minutes?: number
}

type CourseVideo = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  video_url: string
  duration_seconds: number | null
  order_index: number
  created_at: string
}


type CourseSection = {
  id: string
  course_id: string
  title: string
  description: string | null
  order_index: number
  created_at: string
}

type CourseTest = {
  id: string
  course_id: string
  section_id: string | null
  title: string
  description: string | null
  questions: any[] // JSON массив вопросов
  passing_score: number | null
  time_limit_minutes: number | null
  allow_retake: boolean
  order_index: number
  created_at: string
}

type CourseMaterial = {
  id: string
  section_id: string
  course_id: string
  file_name: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

export default function CourseDetail() {
  const { id, courseId } = useParams<{ id?: string; courseId?: string }>()
  const actualId = id || courseId
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'overview' | 'sections' | 'video' | 'test'>('overview')
  const [selectedVideo, setSelectedVideo] = useState<CourseVideo | null>(null)
  const [course, setCourse] = useState<Course | null>(null)
  const [sections, setSections] = useState<CourseSection[]>([])
  const [videos, setVideos] = useState<CourseVideo[]>([])
  const [tests, setTests] = useState<CourseTest[]>([])
  const [materials, setMaterials] = useState<CourseMaterial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Модальные окна
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false)
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false)
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false)
  const [isTestModalOpen, setIsTestModalOpen] = useState(false)
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false)
  const [editingSection, setEditingSection] = useState<CourseSection | null>(null)
  const [editingVideo, setEditingVideo] = useState<CourseVideo | null>(null)
  const [editingTest, setEditingTest] = useState<CourseTest | null>(null)
  const [selectedSectionForMaterial, setSelectedSectionForMaterial] = useState<string | null>(null)
  const [uploadingMaterial, setUploadingMaterial] = useState(false)
  
  // Форма редактирования курса
  const [courseForm, setCourseForm] = useState({
    title: '',
    description: '',
    category: '',
    customCategory: '',
    status: 'draft' as 'published' | 'draft',
  })
  const [savingCourse, setSavingCourse] = useState(false)

  // Стандартные категории курсов для проверок
  const inspectionCategories = [
    'Пожарная безопасность',
    'Охрана труда',
    'Санитарно-эпидемиологическая защищенность',
    'Антитеррор',
    'Оснащение для инвалидов ',
  ]

  // Функции для редактирования курса
  function handleOpenCourseModal() {
    if (course) {
      const category = course.category || ''
      const isCustomCategory = category && !inspectionCategories.includes(category)
      
      setCourseForm({
        title: course.title,
        description: course.description || '',
        category: isCustomCategory ? 'custom' : category,
        customCategory: isCustomCategory ? category : '',
        status: course.status,
      })
    }
    setIsCourseModalOpen(true)
  }

  async function handleSaveCourse() {
    if (!actualId || !courseForm.title.trim()) {
      notify.warn('Введите название курса')
      return
    }

    setSavingCourse(true)
    try {
      const category = courseForm.category === 'custom'
        ? courseForm.customCategory.trim()
        : courseForm.category.trim()

      await apiClient.patch(`/functions/v1/courses/${actualId}`, {
        title: courseForm.title.trim(),
        description: courseForm.description.trim() || null,
        status: courseForm.status,
        category: category || null,
      })
      notify.success('Курс сохранён')
      setIsCourseModalOpen(false)
      await loadCourseData()
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения курса')
    } finally {
      setSavingCourse(false)
    }
  }
  
  // Форма раздела
  const [sectionForm, setSectionForm] = useState({
    title: '',
    description: '',
  })
  const [savingSection, setSavingSection] = useState(false)

  // Форма видео
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    youtubeUrl: '',
    section_id: null as string | null,
    duration_seconds: null as number | null,
  })
  const [savingVideo, setSavingVideo] = useState(false)

  // Форма теста
  const [testForm, setTestForm] = useState({
    title: '',
    description: '',
    section_id: null as string | null,
    passing_score: 70,
    time_limit_minutes: null as number | null,
    allow_retake: false,
    questions: [] as Array<{
      id: string
      question: string
      type: 'single' | 'multiple'
      options: Array<{ text: string; isCorrect: boolean }>
    }>,
  })
  const [savingTest, setSavingTest] = useState(false)
  const [parsingFile, setParsingFile] = useState(false)

  useEffect(() => {
    if (actualId) {
      loadCourseData()
    }
  }, [actualId])

  // Автоматически выбираем первое видео при загрузке
  useEffect(() => {
    if (activeTab === 'overview' && videos.length > 0 && !selectedVideo) {
      // Сначала пробуем найти видео в первом разделе
      const firstSection = sections[0]
      if (firstSection) {
        const firstSectionVideo = videos.find(v => v.section_id === firstSection.id)
        if (firstSectionVideo) {
          setSelectedVideo(firstSectionVideo)
          return
        }
      }
      // Если нет видео в разделах, берем первое видео без раздела
      const firstVideo = videos.find(v => !v.section_id) || videos[0]
      if (firstVideo) {
        setSelectedVideo(firstVideo)
      }
    }
  }, [videos.length, sections.length, activeTab])

  async function loadCourseData() {
    if (!actualId) return

    setLoading(true)
    setError(null)
    try {
      const courses = await getCoursesList()
      const courseData = (courses ?? []).find((c: any) => c.id === actualId)
      if (!courseData) {
        setError('Курс не найден')
        setLoading(false)
        return
      }

      setCourse(courseData as unknown as Course)

      await loadSections()
      await loadVideos()
      await loadTests()
      await loadMaterials()
    } catch (err: any) {
      console.error('Error loading course data:', err)
      // Обрабатываем AbortError и таймауты
      if (err?.name === 'AbortError' || err?.message?.includes('aborted') || err?.message?.includes('превысил')) {
        setError('Загрузка данных курса заняла слишком много времени. Попробуйте обновить страницу.')
      } else {
        setError('Ошибка загрузки данных курса')
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadMaterials() {
    if (!actualId) return
    try {
      const data = await getCourseSectionMaterials({ course_id: actualId })
      const sorted = [...(data ?? [])].sort((a: any, b: any) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0
        return tb - ta
      })
      setMaterials(sorted as unknown as CourseMaterial[])
    } catch (err) {
      console.error('Error loading materials:', err)
      setMaterials([])
    }
  }

  async function loadSections() {
    if (!actualId) return
    try {
      const data = await getCourseSections({ course_id: actualId })
      const sorted = [...(data ?? [])].sort(
        (a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0),
      )
      setSections(sorted as unknown as CourseSection[])
    } catch (err) {
      console.error('Error loading sections:', err)
      setSections([])
    }
  }

  async function loadVideos() {
    if (!actualId) return
    try {
      const data = await getCourseVideos({ course_id: actualId })
      const sorted = [...(data ?? [])].sort(
        (a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0),
      )
      setVideos(sorted as unknown as CourseVideo[])
    } catch (err) {
      console.error('Error loading videos:', err)
      setVideos([])
    }
  }

  async function loadTests() {
    if (!actualId) return
    try {
      const data = await getTestsList({ course_id: actualId })
      const sorted = [...(data ?? [])].sort(
        (a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0),
      )
      setTests(sorted as unknown as CourseTest[])
    } catch (err) {
      console.error('Error loading tests:', err)
      setTests([])
    }
  }

  async function handleSaveVideo() {
    if (!actualId) return
    if (!videoForm.title.trim()) {
      notify.warn('Введите название видео')
      return
    }

    if (!videoForm.youtubeUrl.trim()) {
      notify.warn('Введите ссылку на YouTube')
      return
    }

    const videoId = extractYouTubeId(videoForm.youtubeUrl)
    if (!videoId) {
      notify.warn('Укажите корректную YouTube-ссылку')
      return
    }

    setSavingVideo(true)
    try {
      const payload = {
        course_id: actualId,
        section_id: videoForm.section_id,
        title: videoForm.title.trim(),
        description: videoForm.description.trim() || null,
        video_url: videoForm.youtubeUrl.trim(),
        duration_seconds: videoForm.duration_seconds,
      }
      if (editingVideo) {
        await apiClient.patch(`/functions/v1/course-videos/${editingVideo.id}`, payload)
        notify.success('Видео обновлено')
      } else {
        await apiClient.post('/functions/v1/course-videos', payload)
        notify.success('Видео добавлено')
      }
      setIsVideoModalOpen(false)
      setEditingVideo(null)
      await loadVideos()
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения видео')
    } finally {
      setSavingVideo(false)
    }
  }

  async function handleDeleteVideo(videoId: string) {
    try {
      await apiClient.delete(`/functions/v1/course-videos/${videoId}`)
      notify.success('Видео удалено')
      await loadVideos()
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления видео')
    }
  }

  function handleOpenVideoModal(video?: CourseVideo, sectionId?: string) {
    if (video) {
      setEditingVideo(video)
      setVideoForm({
        title: video.title,
        description: video.description || '',
        youtubeUrl: video.video_url,
        section_id: video.section_id || null,
        duration_seconds: video.duration_seconds,
      })
    } else {
      setEditingVideo(null)
      setVideoForm({ 
        title: '', 
        description: '', 
        youtubeUrl: '', 
        section_id: sectionId || null, 
        duration_seconds: null 
      })
    }
    setIsVideoModalOpen(true)
  }

  function handleAddQuestion() {
    setTestForm({
      ...testForm,
      questions: [
        ...testForm.questions,
        {
          id: Date.now().toString(),
          question: '',
          type: 'single',
          options: [
            { text: '', isCorrect: false },
            { text: '', isCorrect: false },
          ],
        },
      ],
    })
  }

  // Функция перемешивания ответов для всех вопросов
  function handleShuffleAllAnswers() {
    if (testForm.questions.length === 0) {
      return
    }

    const shuffledQuestions = testForm.questions.map(question => {
      // Создаем копию массива вариантов ответов
      const shuffledOptions = [...question.options]

      // Алгоритм Fisher-Yates для перемешивания
      for (let i = shuffledOptions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffledOptions[i], shuffledOptions[j]] = [shuffledOptions[j], shuffledOptions[i]]
      }

      // Возвращаем вопрос с перемешанными вариантами
      // Важно: сохраняем все свойства вопроса, включая правильность ответов
      return { ...question, options: shuffledOptions }
    })

    setTestForm({
      ...testForm,
      questions: shuffledQuestions,
    })
  }

  function handleUpdateQuestion(index: number, field: string, value: any) {
    const updated = [...testForm.questions]
    updated[index] = { ...updated[index], [field]: value }
    setTestForm({ ...testForm, questions: updated })
  }

  function handleUpdateOption(questionIndex: number, optionIndex: number, field: string, value: any) {
    const updated = [...testForm.questions]
    updated[questionIndex].options[optionIndex] = {
      ...updated[questionIndex].options[optionIndex],
      [field]: value,
    }
    setTestForm({ ...testForm, questions: updated })
  }

  function handleAddOption(questionIndex: number) {
    const updated = [...testForm.questions]
    updated[questionIndex].options.push({ text: '', isCorrect: false })
    setTestForm({ ...testForm, questions: updated })
  }

  function handleRemoveQuestion(index: number) {
    if (testForm.questions.length <= 1) {
      notify.warn('Нельзя удалить последний вопрос. В тесте должен быть хотя бы один вопрос.')
      return
    }

    if (confirm('Вы уверены, что хотите удалить этот вопрос?')) {
      const updated = testForm.questions.filter((_, i) => i !== index)
      setTestForm({ ...testForm, questions: updated })
    }
  }

  // Парсер .txt файла с тестами
  // Формат: 
  // Q: Вопрос?
  // - Вариант 1
  // + Правильный вариант
  // - Вариант 3
  // 
  // Q: Следующий вопрос (несколько правильных)?
  // * Вариант 1 (правильный)
  // - Вариант 2
  // * Вариант 3 (правильный)
  function parseTestFile(content: string): Array<{
    id: string
    question: string
    type: 'single' | 'multiple'
    options: Array<{ text: string; isCorrect: boolean }>
  }> {
    const questions: Array<{
      id: string
      question: string
      type: 'single' | 'multiple'
      options: Array<{ text: string; isCorrect: boolean }>
    }> = []

    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    let currentQuestion: { question: string; options: Array<{ text: string; isCorrect: boolean }> } | null = null

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]

      // Обнаружение вопроса (Q:, Q., или просто номер вопроса)
      if (line.match(/^Q[:\\.]\s*(.+)/i) || line.match(/^(\d+)[\\.]\s*(.+)/)) {
        // Сохраняем предыдущий вопрос если есть
        if (currentQuestion && currentQuestion.options.length > 0) {
          const correctCount = currentQuestion.options.filter(o => o.isCorrect).length
          questions.push({
            id: Date.now().toString() + Math.random(),
            question: currentQuestion.question,
            type: correctCount === 1 ? 'single' : 'multiple',
            options: currentQuestion.options,
          })
        }

        // Начинаем новый вопрос
        const questionMatch = line.match(/^Q[:\\.]\s*(.+)/i) || line.match(/^(\d+)[\\.]\s*(.+)/)
        currentQuestion = {
          question: questionMatch ? (questionMatch[2] || questionMatch[1]) : line,
          options: [],
        }
      }
      // Обнаружение варианта ответа
      else if (line.match(/^[-•]\s*(.+)/) || line.match(/^[+*]\s*(.+)/)) {
        if (!currentQuestion) {
          // Если нет вопроса, создаем пустой
          currentQuestion = { question: '', options: [] }
        }

        const isCorrect = line.startsWith('+') || line.startsWith('*')
        const optionText = line.replace(/^[-•+*]\s*/, '').trim()

        if (optionText) {
          currentQuestion.options.push({
            text: optionText,
            isCorrect,
          })
        }
      }
      // Если строка не пустая и не соответствует формату, добавляем к текущему вопросу
      else if (currentQuestion && line.length > 0) {
        if (currentQuestion.question) {
          currentQuestion.question += ' ' + line
        } else {
          currentQuestion.question = line
        }
      }
    }

    // Сохраняем последний вопрос
    if (currentQuestion && currentQuestion.options.length > 0) {
      const correctCount = currentQuestion.options.filter(o => o.isCorrect).length
      questions.push({
        id: Date.now().toString() + Math.random(),
        question: currentQuestion.question,
        type: correctCount === 1 ? 'single' : 'multiple',
        options: currentQuestion.options,
      })
    }

    return questions
  }

  async function handleTestFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.txt')) {
      notify.warn('Пожалуйста, выберите .txt файл')
      return
    }

    setParsingFile(true)
    try {
      const text = await file.text()
      const parsedQuestions = parseTestFile(text)

      if (parsedQuestions.length === 0) {
        notify.warn('Не удалось распознать вопросы в файле. Проверьте формат.')
        setParsingFile(false)
        return
      }

      if (!testForm.title.trim()) {
        setTestForm({
          ...testForm,
          title: file.name.replace('.txt', ''),
          questions: parsedQuestions,
        })
      } else {
        setTestForm({
          ...testForm,
          questions: parsedQuestions,
        })
      }

      notify.success(`Успешно загружено ${parsedQuestions.length} вопросов из файла!`)
    } catch (err) {
      console.error('Error parsing test file:', err)
      notify.error('Ошибка чтения файла')
    } finally {
      setParsingFile(false)
    }
  }

  async function handleSaveTest() {
    if (!actualId || !testForm.title.trim()) {
      notify.warn('Введите название теста')
      return
    }

    if (testForm.questions.length === 0) {
      notify.warn('Добавьте хотя бы один вопрос')
      return
    }

    for (const q of testForm.questions) {
      if (!q.question.trim()) {
        notify.warn('Все вопросы должны иметь текст')
        return
      }
      if (q.options.length < 2) {
        notify.warn('Каждый вопрос должен иметь минимум 2 варианта ответа')
        return
      }
      const correctCount = q.options.filter((o) => o.isCorrect).length
      if (correctCount === 0) {
        notify.warn('Каждый вопрос должен иметь хотя бы один правильный ответ')
        return
      }
      if (q.type === 'single' && correctCount > 1) {
        notify.warn('Вопрос с одним правильным ответом должен иметь только один правильный вариант')
        return
      }
    }

    setSavingTest(true)
    try {
      const payload = {
        course_id: actualId,
        section_id: testForm.section_id,
        title: testForm.title.trim(),
        description: testForm.description.trim() || null,
        questions: testForm.questions,
        passing_score: testForm.passing_score,
        time_limit_minutes: testForm.time_limit_minutes,
        allow_retake: testForm.allow_retake,
      }
      if (editingTest) {
        await apiClient.patch(`/functions/v1/tests/${editingTest.id}`, payload)
        notify.success('Тест обновлён')
      } else {
        await apiClient.post('/functions/v1/tests', payload)
        notify.success('Тест создан')
      }
      setIsTestModalOpen(false)
      setEditingTest(null)
      await loadTests()
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения теста')
    } finally {
      setSavingTest(false)
    }
  }

  function handleOpenTestModal(test?: CourseTest) {
    if (test) {
      setEditingTest(test)
      setTestForm({
        title: test.title,
        description: test.description || '',
        section_id: test.section_id || null,
        passing_score: test.passing_score || 70,
        time_limit_minutes: test.time_limit_minutes || null,
        allow_retake: test.allow_retake || false,
        questions: test.questions || [],
      })
    } else {
      setEditingTest(null)
      setTestForm({
        title: '',
        description: '',
        section_id: null,
        passing_score: 70,
        time_limit_minutes: null,
        allow_retake: false,
        questions: [],
      })
    }
    setIsTestModalOpen(true)
  }

  async function handleDeleteTest(testId: string) {
    try {
      await apiClient.delete(`/functions/v1/tests/${testId}`)
      notify.success('Тест удалён')
      await loadTests()
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления теста')
    }
  }

  // Функции для управления разделами
  async function handleSaveSection() {
    if (!actualId || !sectionForm.title.trim()) {
      notify.warn('Введите название раздела')
      return
    }

    setSavingSection(true)
    try {
      const payload = {
        course_id: actualId,
        title: sectionForm.title.trim(),
        description: sectionForm.description.trim() || null,
      }
      if (editingSection) {
        await apiClient.patch(`/functions/v1/course-sections/${editingSection.id}`, payload)
        notify.success('Раздел обновлён')
      } else {
        await apiClient.post('/functions/v1/course-sections', {
          ...payload,
          order_index: sections.length,
        })
        notify.success('Раздел создан')
      }
      setIsSectionModalOpen(false)
      setEditingSection(null)
      await loadSections()
    } catch (err: any) {
      handleApiError(err, 'Ошибка сохранения раздела')
    } finally {
      setSavingSection(false)
    }
  }

  function handleOpenSectionModal(section?: CourseSection) {
    if (section) {
      setEditingSection(section)
      setSectionForm({
        title: section.title,
        description: section.description || '',
      })
    } else {
      setEditingSection(null)
      setSectionForm({ title: '', description: '' })
    }
    setIsSectionModalOpen(true)
  }

  async function handleDeleteSection(sectionId: string) {
    if (!confirm('Вы уверены, что хотите удалить этот раздел? Все видео и тесты этого раздела останутся, но будут без раздела.')) {
      return
    }

    try {
      await apiClient.delete(`/functions/v1/course-sections/${sectionId}`)
      notify.success('Раздел удалён')
      await loadSections()
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления раздела')
    }
  }

  async function handleUploadMaterial(file: File, sectionId: string) {
    if (!actualId || !file) {
      notify.warn('Выберите файл')
      return
    }

    setUploadingMaterial(true)
    try {
      await uploadCourseSectionMaterial(file, actualId, sectionId)
      notify.success(`Файл "${file.name}" загружен`)
      await loadMaterials()
    } catch (err: any) {
      handleApiError(err, 'Ошибка загрузки файла')
    } finally {
      setUploadingMaterial(false)
    }
  }

  async function handleDeleteMaterial(materialId: string, _filePath: string) {
    if (!confirm('Вы уверены, что хотите удалить этот файл?')) {
      return
    }

    try {
      await deleteCourseSectionMaterial(materialId)
      notify.success('Файл удалён')
      await loadMaterials()
    } catch (err: any) {
      handleApiError(err, 'Ошибка удаления материала')
    }
  }

  async function handleDownloadMaterial(materialId: string, fileName: string) {
    try {
      const url = await getCourseSectionMaterialDownloadURL(materialId)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (err: any) {
      handleApiError(err, 'Ошибка скачивания файла')
    }
  }

  function formatFileSize(bytes: number | null): string {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} Б`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="p-6 md:p-10 max-w-container mx-auto">
        <Card padding="md" className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <p className="text-red-600 dark:text-red-400">{error || 'Курс не найден'}</p>
          <Button onClick={() => navigate('/sa/courses')} className="mt-4">
            Вернуться к курсам
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="mb-8">
        <Button variant="ghost" onClick={() => navigate('/sa/courses')} className="mb-4">
          ← Назад к курсам
        </Button>
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h1 className="h2 mb-2">{course.title}</h1>
            <div className="flex items-center gap-3">
              {course.category && (
                <Badge variant="info" size="sm">
                  {course.category}
                </Badge>
              )}
              <Badge
                variant={course.status === 'published' ? 'success' : 'warning'}
                size="sm"
              >
                {course.status === 'published' ? 'Опубликован' : 'Черновик'}
              </Badge>
            </div>
          </div>
          <Button onClick={handleOpenCourseModal} variant="outline" className="ml-4">
            Редактировать курс
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'overview'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Обзор
          </button>
          <button
            onClick={() => setActiveTab('sections')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'sections'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Уроки ({sections.length})
          </button>
          <button
            onClick={() => setActiveTab('video')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'video'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Видео ({videos.length})
          </button>
          <button
            onClick={() => setActiveTab('test')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'test'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Тесты ({tests.length})
          </button>
        </div>
      </div>

      {/* Overview Tab - Красивый макет как на скриншоте */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Левая колонка - Видео плеер (2/3 ширины) */}
            <div className="lg:col-span-2 space-y-4">
              <Card padding="lg" className="bg-white dark:bg-gray-800">
                {selectedVideo ? (
                  <div className="space-y-4">
                    <div className="aspect-video w-full bg-black rounded-lg overflow-hidden shadow-lg">
                      {isYouTubeUrl(selectedVideo.video_url) ? (
                        <iframe
                          title={selectedVideo.title}
                          src={toYouTubeEmbedUrl(selectedVideo.video_url)}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={selectedVideo.video_url}
                          controls
                          className="w-full h-full"
                        >
                          Ваш браузер не поддерживает видео.
                        </video>
                      )}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                        {selectedVideo.title}
                      </h2>
                      {selectedVideo.description && (
                        <p className="text-gray-600 dark:text-gray-400 mb-3">
                          {selectedVideo.description}
                        </p>
                      )}
                      {selectedVideo.duration_seconds && (
                        <p className="text-sm text-gray-500 dark:text-gray-500">
                          ⏱️ {Math.floor(selectedVideo.duration_seconds / 60)}:
                          {(selectedVideo.duration_seconds % 60).toString().padStart(2, '0')}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="aspect-video w-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 rounded-lg flex items-center justify-center">
                    <div className="text-center">
                      <svg
                        className="w-20 h-20 mx-auto text-gray-400 dark:text-gray-600 mb-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <p className="text-gray-500 dark:text-gray-400 font-medium">
                        Выберите урок для просмотра
                      </p>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Правая колонка - Список уроков (1/3 ширины) */}
            <div className="lg:col-span-1">
              <Card padding="lg" className="bg-white dark:bg-gray-800 sticky top-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">Уроки</h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleOpenSectionModal()}
                    title="Добавить урок"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                  </Button>
                </div>

                {/* Общая информация о курсе */}
                {(() => {
                  const totalDuration = videos.reduce((sum, v) => sum + (v.duration_seconds || 0), 0)
                  const hours = Math.floor(totalDuration / 3600)
                  const minutes = Math.floor((totalDuration % 3600) / 60)
                  return (
                    <div className="mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Общая продолжительность:{' '}
                        {hours > 0 && (
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {hours} {hours === 1 ? 'час' : hours < 5 ? 'часа' : 'часов'}
                          </span>
                        )}{' '}
                        {minutes > 0 && (
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {minutes} {minutes === 1 ? 'минута' : minutes < 5 ? 'минуты' : 'минут'}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {sections.length}{' '}
                        {sections.length === 1
                          ? 'урок'
                          : sections.length < 5
                            ? 'урока'
                            : 'уроков'}
                      </p>
                    </div>
                  )
                })()}

                {/* Список уроков */}
                {sections.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p className="text-sm mb-4">Уроки пока не добавлены</p>
                    <Button size="sm" onClick={() => handleOpenSectionModal()}>
                      + Добавить урок
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[600px] overflow-y-auto">
                    {sections.map((section, index) => {
                      const sectionVideos = videos.filter((v) => v.section_id === section.id)
                      const sectionDuration = sectionVideos.reduce(
                        (sum, v) => sum + (v.duration_seconds || 0),
                        0,
                      )
                      const sectionMinutes = Math.floor(sectionDuration / 60)
                      const firstVideo = sectionVideos.length > 0 ? sectionVideos[0] : null

                      return (
                        <div key={section.id} className="space-y-1">
                          <div
                            className={`group cursor-pointer rounded-lg p-3 transition-all ${
                              selectedVideo?.section_id === section.id && !sectionVideos.find(v => v.id === selectedVideo.id)
                                ? 'bg-primary/10 border-2 border-primary dark:bg-primary/20'
                                : 'bg-gray-50 dark:bg-gray-700/50 border-2 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700'
                            }`}
                            onClick={() => {
                              if (firstVideo) {
                                setSelectedVideo(firstVideo)
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 dark:bg-primary/30 flex items-center justify-center text-primary font-bold text-sm mt-0.5">
                                {index + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="font-semibold text-sm text-gray-900 dark:text-white line-clamp-2">
                                    Урок {index + 1}: {section.title}
                                  </h4>
                                  <div className="flex gap-1">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleOpenVideoModal(undefined, section.id)
                                      }}
                                      className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-primary"
                                      title="Добавить видео"
                                    >
                                      <svg
                                        className="w-4 h-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M12 4v16m8-8H4"
                                        />
                                      </svg>
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleOpenSectionModal(section)
                                      }}
                                      className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                                      title="Редактировать"
                                    >
                                      <svg
                                        className="w-4 h-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                </div>
                                <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                  <span>📹 {sectionVideos.length}</span>
                                  {sectionMinutes > 0 && (
                                    <span>
                                      ⏱️ {sectionMinutes}{' '}
                                      {sectionMinutes === 1
                                        ? 'мин'
                                        : sectionMinutes < 5
                                          ? 'мин'
                                          : 'мин'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Список видео внутри урока */}
                          {sectionVideos.length > 0 && (
                            <div className="ml-11 space-y-1">
                              {sectionVideos.map((video, videoIndex) => (
                                <div
                                  key={video.id}
                                  className={`group/video cursor-pointer rounded-lg p-2 transition-all ${
                                    selectedVideo?.id === video.id
                                      ? 'bg-primary/10 border border-primary dark:bg-primary/20'
                                      : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                                  }`}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedVideo(video)
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="flex-shrink-0 w-6 h-6 rounded bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs text-gray-600 dark:text-gray-400">
                                      <svg
                                        className="w-3 h-3"
                                        fill="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path d="M8 5v14l11-7z" />
                                      </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-medium text-gray-900 dark:text-white truncate">
                                        {video.title}
                                      </p>
                                      {video.duration_seconds && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                          {Math.floor(video.duration_seconds / 60)}:
                                          {(video.duration_seconds % 60).toString().padStart(2, '0')}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover/video:opacity-100 transition-opacity">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handleOpenVideoModal(video)
                                        }}
                                        className="text-gray-400 hover:text-primary"
                                        title="Редактировать"
                                      >
                                        <svg
                                          className="w-3 h-3"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                          />
                                        </svg>
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          if (confirm('Удалить это видео?')) {
                                            handleDeleteVideo(video.id)
                                          }
                                        }}
                                        className="text-gray-400 hover:text-red-600"
                                        title="Удалить"
                                      >
                                        <svg
                                          className="w-3 h-3"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                          />
                                        </svg>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>

          {/* Описание курса вверху */}
          {course.description && (
            <Card padding="lg" className="bg-white dark:bg-gray-800">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Описание</h3>
              <div className="prose dark:prose-invert max-w-none">
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {course.description}
                </p>
              </div>
            </Card>
          )}

          {/* Материалы урока */}
          <Card padding="lg" className="bg-white dark:bg-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Материалы урока</h3>
              <Button
                size="sm"
                onClick={() => {
                  if (sections.length === 0) {
                    notify.warn('Сначала создайте урок, чтобы добавить материалы')
                    return
                  }
                  setIsMaterialModalOpen(true)
                }}
              >
                + Загрузить материал
              </Button>
            </div>

            {/* Таблица материалов */}
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-600">
              {/* Заголовки таблицы */}
              <div className="grid grid-cols-12 gap-4 p-3 border-b border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-700">
                <div className="col-span-6">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Название</span>
                </div>
                <div className="col-span-3 text-center">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Размер</span>
                </div>
                <div className="col-span-3 text-right">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Действие</span>
                </div>
              </div>

              {/* Список материалов */}
              {materials.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  <svg
                    className="w-12 h-12 mx-auto mb-3 text-gray-400 dark:text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <p className="text-sm">Материалы урока пока не добавлены</p>
                  <p className="text-xs mt-1">Загрузите файлы для скачивания учащимися</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200 dark:divide-gray-600">
                  {materials.map((material) => {
                    const section = sections.find(s => s.id === material.section_id)
                    return (
                      <div
                        key={material.id}
                        className="grid grid-cols-12 gap-4 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                      >
                        <div className="col-span-6 flex items-center gap-3">
                          <svg
                            className="w-5 h-5 text-gray-500 dark:text-gray-400 flex-shrink-0"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                            />
                          </svg>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {material.file_name}
                            </p>
                            {section && (
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                Урок: {section.title}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="col-span-3 flex items-center justify-center">
                          <span className="text-sm text-gray-600 dark:text-gray-400">
                            {formatFileSize(material.file_size)}
                          </span>
                        </div>
                        <div className="col-span-3 flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadMaterial(material.id, material.file_name)}
                            className="text-primary hover:text-primary/80"
                          >
                            <svg
                              className="w-4 h-4 mr-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                              />
                            </svg>
                            Скачать
                          </Button>
                          <button
                            onClick={() => handleDeleteMaterial(material.id, material.file_path)}
                            className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            title="Удалить"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Sections Tab - Управление уроками */}
      {activeTab === 'sections' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="h4">Управление уроками</h2>
            <Button onClick={() => handleOpenSectionModal()}>
              + Добавить урок
            </Button>
          </div>

          {sections.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                <p>Уроки пока не добавлены</p>
                <p className="text-sm mt-2">Уроки помогают организовать курс по темам</p>
                <Button onClick={() => handleOpenSectionModal()} className="mt-4">
                  Добавить первый урок
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {sections.map((section) => {
                const sectionVideos = videos.filter(v => v.section_id === section.id)
                const sectionTests = tests.filter(t => t.section_id === section.id)
                return (
                  <Card key={section.id} padding="md">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-2">{section.title}</h3>
                        {section.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                            {section.description}
                          </p>
                        )}
                        <div className="flex gap-4 text-sm text-gray-500">
                          <span>📹 Видео: {sectionVideos.length}</span>
                          <span>📝 Тесты: {sectionTests.length}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 ml-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenSectionModal(section)}
                        >
                          Редактировать
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteSection(section.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Удалить
                        </Button>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Video Tab */}
      {activeTab === 'video' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="h4">Видео материалы</h2>
            <Button onClick={() => handleOpenVideoModal(undefined)}>
              + Добавить видео
            </Button>
          </div>

          {videos.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                <p>Видео материалы пока не добавлены</p>
                <Button onClick={() => handleOpenVideoModal(undefined)} className="mt-4">
                  Добавить первое видео
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {videos.map((video) => (
                <Card key={video.id} padding="md">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">{video.title}</h3>
                      {video.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                          {video.description}
                        </p>
                      )}
                      {video.duration_seconds && (
                        <p className="text-xs text-gray-500">
                          ⏱️ {Math.floor(video.duration_seconds / 60)}:{(video.duration_seconds % 60).toString().padStart(2, '0')}
                        </p>
                      )}
                      <div className="mt-4 aspect-video w-full max-w-2xl bg-black/40 rounded-lg overflow-hidden">
                        {isYouTubeUrl(video.video_url) ? (
                          <iframe
                            title={video.title}
                            src={toYouTubeEmbedUrl(video.video_url)}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            src={video.video_url}
                            controls
                            className="w-full h-full"
                          >
                            Ваш браузер не поддерживает видео.
                          </video>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenVideoModal(video)}
                      >
                        Редактировать
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteVideo(video.id)}
                      >
                        Удалить
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Test Tab */}
      {activeTab === 'test' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="h4">Тесты</h2>
            <Button onClick={() => handleOpenTestModal()}>
              + Добавить тест
            </Button>
          </div>

          {tests.length === 0 ? (
            <Card padding="md">
              <div className="text-center py-12 text-gray-500">
                <p>Тесты пока не добавлены</p>
                <Button onClick={() => handleOpenTestModal()} className="mt-4">
                  Добавить первый тест
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {tests.map((test) => (
                <Card key={test.id} padding="md">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">{test.title}</h3>
                      {test.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                          {test.description}
                        </p>
                      )}
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        <p>❓ Вопросов: {test.questions?.length || 0}</p>
                        {test.passing_score && (
                          <p>✅ Проходной балл: {test.passing_score}%</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate(`/sa/courses/${actualId}/test/${test.id}`)}
                      >
                        Пройти тест
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenTestModal(test)}
                      >
                        Редактировать
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteTest(test.id)}
                      >
                        Удалить
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Course Edit Modal */}
      <Modal
        isOpen={isCourseModalOpen}
        onClose={() => {
          if (!savingCourse) {
            setIsCourseModalOpen(false)
          }
        }}
        title="Редактировать курс"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название курса"
            placeholder="Введите название..."
            value={courseForm.title}
            onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Введите описание курса..."
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              rows={4}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Категория
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={courseForm.category}
              onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })}
            >
              <option value="">Выберите категорию</option>
              {inspectionCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="custom">Другая категория</option>
            </select>
          </div>
          {courseForm.category === 'custom' && (
            <Input
              label="Введите категорию"
              placeholder="Введите название категории..."
              value={courseForm.customCategory}
              onChange={(e) => setCourseForm({ ...courseForm, customCategory: e.target.value })}
            />
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Статус
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={courseForm.status}
              onChange={(e) => setCourseForm({ ...courseForm, status: e.target.value as 'published' | 'draft' })}
            >
              <option value="draft">Черновик</option>
              <option value="published">Опубликован</option>
            </select>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCourseModalOpen(false)
            }}
            disabled={savingCourse}
          >
            Отмена
          </Button>
          <Button onClick={handleSaveCourse} disabled={savingCourse}>
            {savingCourse ? 'Сохраняем...' : 'Сохранить'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Section Modal */}
      <Modal
        isOpen={isSectionModalOpen}
        onClose={() => {
          if (!savingSection) {
            setIsSectionModalOpen(false)
            setEditingSection(null)
            setSectionForm({ title: '', description: '' })
          }
        }}
                        title={editingSection ? 'Редактировать урок' : 'Создать урок'}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название урока"
            placeholder="Введите название урока..."
            value={sectionForm.title}
            onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание урока 
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Введите описание урока..."
              value={sectionForm.description}
              onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
              rows={3}
            />
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsSectionModalOpen(false)
              setEditingSection(null)
              setSectionForm({ title: '', description: '' })
            }}
            disabled={savingSection}
          >
            Отмена
          </Button>
          <Button onClick={handleSaveSection} disabled={savingSection}>
            {savingSection ? 'Сохраняем...' : editingSection ? 'Сохранить' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Video Modal */}
      <Modal
        isOpen={isVideoModalOpen}
        onClose={() => {
          if (!savingVideo) {
            setIsVideoModalOpen(false)
            setEditingVideo(null)
            setVideoForm({ title: '', description: '', youtubeUrl: '', section_id: null, duration_seconds: null })
          }
        }}
        title={editingVideo ? 'Редактировать видео' : 'Добавить видео'}
        size="lg"
      >
        <div className="space-y-4">
          <Input
            label="Название видео"
            placeholder="Введите название..."
            value={videoForm.title}
            onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Введите описание видео..."
              value={videoForm.description}
              onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Раздел 
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={videoForm.section_id || ''}
              onChange={(e) => setVideoForm({ ...videoForm, section_id: e.target.value || null })}
            >
              <option value="">Без раздела</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="YouTube ссылка"
            placeholder="https://www.youtube.com/watch?v=..."
            value={videoForm.youtubeUrl}
            onChange={(e) => setVideoForm({ ...videoForm, youtubeUrl: e.target.value })}
            required
          />
          <Input
            label="Длительность (секунды)"
            type="number"
            value={videoForm.duration_seconds?.toString() || ''}
            onChange={(e) => setVideoForm({
              ...videoForm,
              duration_seconds: e.target.value ? parseInt(e.target.value) : null,
            })}
          />
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsVideoModalOpen(false)
              setEditingVideo(null)
              setVideoForm({ title: '', description: '', youtubeUrl: '', section_id: null, duration_seconds: null })
            }}
            disabled={savingVideo}
          >
            Отмена
          </Button>
          <Button onClick={handleSaveVideo} disabled={savingVideo}>
            {savingVideo ? 'Сохраняем...' : editingVideo ? 'Сохранить' : 'Добавить'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Test Modal */}
      <Modal
        isOpen={isTestModalOpen}
        onClose={() => {
          setIsTestModalOpen(false)
          setEditingTest(null)
          setTestForm({ title: '', description: '', section_id: null, passing_score: 70, time_limit_minutes: null, allow_retake: false, questions: [] })
        }}
        title={editingTest ? 'Редактировать тест' : 'Создать тест'}
        size="xl"
      >
        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          <Input
            label="Название теста"
            placeholder="Введите название..."
            value={testForm.title}
            onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Описание
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Введите описание теста..."
              value={testForm.description}
              onChange={(e) => setTestForm({ ...testForm, description: e.target.value })}
              rows={2}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Раздел 
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={testForm.section_id || ''}
              onChange={(e) => setTestForm({ ...testForm, section_id: e.target.value || null })}
            >
              <option value="">Без раздела</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Проходной балл (%)"
            type="number"
            min="0"
            max="100"
            value={testForm.passing_score.toString()}
            onChange={(e) => setTestForm({
              ...testForm,
              passing_score: parseInt(e.target.value) || 70,
            })}
          />
          <Input
            label="Время на прохождение (минуты)"
            type="number"
            min="1"
            placeholder="Оставьте пустым для неограниченного времени"
            value={testForm.time_limit_minutes?.toString() || ''}
            onChange={(e) => setTestForm({
              ...testForm,
              time_limit_minutes: e.target.value ? parseInt(e.target.value) : null,
            })}
          />
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="allow_retake"
              checked={testForm.allow_retake}
              onChange={(e) => setTestForm({ ...testForm, allow_retake: e.target.checked })}
              className="w-4 h-4"
            />
            <label htmlFor="allow_retake" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Разрешить повторное прохождение теста
            </label>
          </div>

          {/* Загрузка теста из файла */}
          <div className="border border-blue-200 dark:border-blue-800 rounded-lg p-4 bg-blue-50 dark:bg-blue-900/20">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                📄 Загрузить тест из .txt файла
              </label>
              <input
                type="file"
                accept=".txt"
                onChange={handleTestFileSelect}
                disabled={parsingFile}
                className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-2 space-y-1">
              <p><strong>Формат файла:</strong></p>
              <pre className="bg-gray-100 dark:bg-gray-800 p-2 rounded text-xs overflow-x-auto">
{`Q: Вопрос 1?
- Вариант 1 (неправильный)
+ Правильный вариант
- Вариант 3 (неправильный)

Q: Вопрос 2 с несколькими правильными?
* Вариант 1 (правильный)
- Вариант 2
* Вариант 3 (правильный)`}
              </pre>
              <p className="mt-2">
                <strong>Примечание:</strong> Используйте "+" или "*" для правильных ответов, "-" или "•" для неправильных.
              </p>
            </div>
            {parsingFile && (
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                ⏳ Обработка файла...
              </p>
            )}
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-medium">Вопросы ({testForm.questions.length})</h3>
              <div className="flex gap-2">
                {testForm.questions.length > 0 && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={handleShuffleAllAnswers}
                    title="Перемешать варианты ответов для всех вопросов"
                  >
                    🔄 Перемешать ответы
                  </Button>
                )}
                <Button size="sm" onClick={handleAddQuestion}>
                  + Добавить вопрос
                </Button>
              </div>
            </div>

            {testForm.questions.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                Добавьте вопросы к тесту
              </p>
            ) : (
              <div className="space-y-6">
                {testForm.questions.map((question, qIndex) => (
                  <Card key={question.id} padding="md" className="border border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-medium">Вопрос {qIndex + 1}</h4>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveQuestion(qIndex)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        🗑️ Удалить
                      </Button>
                    </div>
                    <Input
                      placeholder="Текст вопроса..."
                      value={question.question}
                      onChange={(e) => handleUpdateQuestion(qIndex, 'question', e.target.value)}
                      className="mb-3"
                    />
                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Тип вопроса
                      </label>
                      <select
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                        value={question.type}
                        onChange={(e) => handleUpdateQuestion(qIndex, 'type', e.target.value)}
                      >
                        <option value="single">Один правильный ответ</option>
                        <option value="multiple">Несколько правильных ответов</option>
                      </select>
                    </div>
                    <div className="space-y-2 mb-3">
                      <div className="flex justify-between items-center">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Варианты ответов
                        </label>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAddOption(qIndex)}
                        >
                          + Добавить вариант
                        </Button>
                      </div>
                      {question.options.map((option, oIndex) => (
                        <div key={oIndex} className="flex items-center gap-2">
                          <input
                            type={question.type === 'single' ? 'radio' : 'checkbox'}
                            checked={option.isCorrect}
                            onChange={(e) => handleUpdateOption(qIndex, oIndex, 'isCorrect', e.target.checked)}
                            className="w-4 h-4"
                          />
                          <Input
                            placeholder={`Вариант ${oIndex + 1}...`}
                            value={option.text}
                            onChange={(e) => handleUpdateOption(qIndex, oIndex, 'text', e.target.value)}
                            className="flex-1"
                          />
                          {question.options.length > 2 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const updated = [...question.options]
                                updated.splice(oIndex, 1)
                                handleUpdateQuestion(qIndex, 'options', updated)
                              }}
                            >
                              ✕
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsTestModalOpen(false)
              setEditingTest(null)
              setTestForm({ title: '', description: '', section_id: null, passing_score: 70, time_limit_minutes: null, allow_retake: false, questions: [] })
            }}
            disabled={savingTest}
          >
            Отмена
          </Button>
          <Button onClick={handleSaveTest} disabled={savingTest}>
            {savingTest ? 'Сохранение...' : editingTest ? 'Сохранить' : 'Создать'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Material Upload Modal */}
      <Modal
        isOpen={isMaterialModalOpen}
        onClose={() => {
          if (!uploadingMaterial) {
            setIsMaterialModalOpen(false)
            setSelectedSectionForMaterial(null)
          }
        }}
        title="Загрузить материал урока"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Выберите урок
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              value={selectedSectionForMaterial || ''}
              onChange={(e) => setSelectedSectionForMaterial(e.target.value || null)}
            >
              <option value="">Выберите урок</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Выберите файл
            </label>
            <input
              type="file"
              id="material-file-input"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return

                if (!selectedSectionForMaterial) {
                  notify.warn('Сначала выберите урок')
                  e.target.value = ''
                  return
                }

                await handleUploadMaterial(file, selectedSectionForMaterial)
                e.target.value = ''
              }}
              disabled={uploadingMaterial || !selectedSectionForMaterial}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Поддерживаются любые типы файлов (PDF, DOC, DOCX, XLS, PPT, ZIP и др.)
            </p>
          </div>

          {uploadingMaterial && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <p className="text-sm text-blue-600 dark:text-blue-400 flex items-center gap-2">
                <svg
                  className="w-4 h-4 animate-spin"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Загрузка файла...
              </p>
            </div>
          )}
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsMaterialModalOpen(false)
              setSelectedSectionForMaterial(null)
            }}
            disabled={uploadingMaterial}
          >
            Отмена
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

