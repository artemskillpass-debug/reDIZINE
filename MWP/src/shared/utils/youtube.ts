/**
 * Утилиты для работы с YouTube-ссылками
 * Преобразует различные форматы YouTube URL в формат для iframe embed
 */

/**
 * Извлекает ID видео из различных форматов YouTube URL
 * Поддерживает:
 * - youtube.com/watch?v=VIDEO_ID
 * - youtu.be/VIDEO_ID
 * - youtube.com/embed/VIDEO_ID
 * - youtube.com/shorts/VIDEO_ID
 * - youtube.com/v/VIDEO_ID
 * - m.youtube.com/watch?v=VIDEO_ID
 * - www.youtube.com/watch?v=VIDEO_ID
 */
export function extractYouTubeId(url: string): string | null {
  if (!url || typeof url !== 'string') return null
  
  try {
    const trimmedUrl = url.trim()
    
    // Если уже embed URL, извлекаем ID из пути
    if (trimmedUrl.includes('youtube.com/embed/')) {
      const match = trimmedUrl.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/)
      if (match?.[1]) return match[1]
    }
    
    // Если URL не содержит протокол, добавляем https://
    let urlToParse = trimmedUrl
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      urlToParse = 'https://' + trimmedUrl
    }
    
    // Парсим URL
    const parsed = new URL(urlToParse)
    
    // youtu.be/VIDEO_ID
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').split('?')[0].split('/')[0]
      if (id && id.length >= 11) return id.substring(0, 11)
    }
    
    // youtube.com (любой поддомен: www, m, и т.д.)
    if (parsed.hostname.includes('youtube.com')) {
      // Из query параметра v
      const videoId = parsed.searchParams.get('v')
      if (videoId && videoId.length >= 11) return videoId.substring(0, 11)
      
      // Из пути /v/VIDEO_ID
      const vMatch = parsed.pathname.match(/\/v\/([a-zA-Z0-9_-]{11})/)
      if (vMatch?.[1]) return vMatch[1]
      
      // Из пути /shorts/VIDEO_ID
      const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)
      if (shortsMatch?.[1]) return shortsMatch[1]
      
      // Из пути /embed/VIDEO_ID
      const embedMatch = parsed.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/)
      if (embedMatch?.[1]) return embedMatch[1]
    }
    
    return null
  } catch (error) {
    console.warn('extractYouTubeId error:', error, 'for URL:', url)
    return null
  }
}

/**
 * Преобразует любой YouTube URL в формат для iframe embed
 * Возвращает URL вида: https://www.youtube.com/embed/VIDEO_ID
 * Если URL не является YouTube-ссылкой, возвращает исходный URL
 */
export function toYouTubeEmbedUrl(source: string): string {
  if (!source || typeof source !== 'string') return source
  
  const id = extractYouTubeId(source)
  if (!id) return source
  
  return `https://www.youtube.com/embed/${id}`
}

/**
 * То же, что toYouTubeEmbedUrl, но возвращает null при некорректной ссылке.
 * Удобно для UI с fallback («Некорректная ссылка» + кнопка открыть оригинал).
 * Поддерживает форматы: watch?v=, youtu.be/, embed/, с параметрами &t=, &si= и т.п.
 */
export function toYouTubeEmbedUrlOrNull(url: string): string | null {
  if (!url || typeof url !== 'string') return null
  const id = extractYouTubeId(url)
  if (!id) return null
  return `https://www.youtube.com/embed/${id}`
}

/**
 * Проверяет, является ли URL YouTube-ссылкой
 */
export function isYouTubeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim().toLowerCase()
  return trimmed.includes('youtube.com') || trimmed.includes('youtu.be')
}

