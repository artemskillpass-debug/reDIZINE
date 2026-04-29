/**
 * Collapsible-блок «Обучение и нормативная база» для страницы журнала.
 * Ссылки на видео задаются в коде: src/shared/config/journalHelpVideos.ts
 * Iframe монтируется только при раскрытии (lazy).
 */
import React, { useState } from 'react'
import Card from '@/shared/ui/Card'
import { getJournalHelpVideo, type JournalHelpVideoDomain } from '@/shared/config/journalHelpVideos'
import { toYouTubeEmbedUrlOrNull } from '@/shared/utils/youtube'

type Props = {
  domain: JournalHelpVideoDomain | string
}

function InfoIcon() {
  return (
    <svg className="w-5 h-5 text-gray-500 dark:text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`w-5 h-5 text-gray-500 dark:text-gray-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  )
}

export function JournalHelpVideoCard({ domain }: Props) {
  const [expanded, setExpanded] = useState(false)
  const video = getJournalHelpVideo(domain)

  if (!video) {
    return null
  }

  const embedUrl = toYouTubeEmbedUrlOrNull(video.youtubeUrl)
  const showFallback = !embedUrl

  return (
    <Card padding="none" className="print:hidden border border-gray-200 dark:border-gray-700 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center gap-2 p-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
        aria-expanded={expanded}
        aria-controls="journal-help-video-content"
        id="journal-help-video-toggle"
      >
        <InfoIcon />
        <span className="flex-1 font-medium text-gray-900 dark:text-white">Обучение и нормативная база</span>
        <ChevronIcon open={expanded} />
      </button>

      <div
        id="journal-help-video-content"
        role="region"
        aria-labelledby="journal-help-video-toggle"
        hidden={!expanded}
        className="border-t border-gray-200 dark:border-gray-700"
      >
        {expanded && (
          <div className="p-4 pt-3 space-y-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{video.title}</h3>
            {video.description && (
              <p className="text-sm text-gray-600 dark:text-gray-400">{video.description}</p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Слева 50%: видео 16:9 на всю ширину колонки */}
              <div className="min-w-0 w-full">
                {showFallback && video.youtubeUrl?.trim() ? (
                  <div className="rounded-lg bg-gray-100 dark:bg-gray-800 p-4 text-sm text-gray-700 dark:text-gray-300">
                    <p className="mb-2">Некорректная ссылка видео</p>
                    <a
                      href={video.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline"
                    >
                      Открыть оригинал в новой вкладке
                    </a>
                  </div>
                ) : embedUrl ? (
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black">
                    <iframe
                      title={video.title}
                      src={embedUrl}
                      className="absolute inset-0 w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : null}
              </div>

              {/* Справа 50%: приказ и ссылка — контент по вертикали по центру */}
              {video.orderLink?.trim() && (
                <div className="min-w-0 w-full p-4 flex flex-col justify-center">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                    Нормативный документ
                  </p>
                  <p className="text-sm text-gray-800 dark:text-gray-200 mb-3">
                    {video.orderTitle}
                  </p>
                  <a
                    href={video.orderLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-2"
                  >
                    Открыть приказ на Adilet
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
