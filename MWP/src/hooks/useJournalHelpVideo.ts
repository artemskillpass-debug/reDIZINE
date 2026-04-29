/**
 * Хук загрузки обучающего/нормативного видео для страницы журнала по domain.
 * Источник: backend GET /functions/v1/journal-help-videos?domain=<domain>
 * (с клиентским фильтром is_enabled=true и берём первый).
 */
import { useEffect, useState } from 'react'
import { getJournalHelpVideos } from '@/shared/api/backendReads'

export type JournalHelpVideo = {
  id: string
  domain: string
  title: string
  description: string | null
  youtube_url: string
  is_enabled: boolean
  created_at: string
}

export type JournalHelpVideoDomain = 'fire' | 'labor' | 'antiterror'

type State =
  | { status: 'loading' }
  | { status: 'success'; data: JournalHelpVideo | null }
  | { status: 'error'; error: Error }
  | { status: 'empty'; data: null }

export function useJournalHelpVideo(domain: JournalHelpVideoDomain | string | null) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    if (!domain || typeof domain !== 'string') {
      setState({ status: 'empty', data: null })
      return
    }

    let mounted = true

    ;(async () => {
      setState({ status: 'loading' })
      try {
        const items = await getJournalHelpVideos({ domain })
        if (!mounted) return

        const enabled = items.find((v) => v.is_enabled !== false && !!v.youtube_url)
        if (!enabled) {
          setState({ status: 'success', data: null })
          return
        }

        setState({
          status: 'success',
          data: {
            id: enabled.id,
            domain: enabled.domain,
            title: enabled.title ?? '',
            description: enabled.description,
            youtube_url: enabled.youtube_url ?? '',
            is_enabled: enabled.is_enabled !== false,
            created_at: enabled.created_at ?? '',
          },
        })
      } catch (err) {
        if (!mounted) return
        setState({
          status: 'error',
          error: err instanceof Error ? err : new Error('Ошибка загрузки видео'),
        })
      }
    })()

    return () => {
      mounted = false
    }
  }, [domain])

  return {
    video: state.status === 'success' ? state.data : null,
    loading: state.status === 'loading',
    error: state.status === 'error' ? state.error : null,
    empty: state.status === 'success' && state.data === null,
  }
}
