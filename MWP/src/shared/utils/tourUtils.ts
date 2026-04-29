/**
 * Утилиты для guided tour (react-joyride).
 * Решают проблемы: target скрыт (sidebar), дубликаты (desktop/mobile), transform на родителях.
 */

const VIEWPORT_PADDING = 2
const DEFAULT_TIMEOUT_MS = 10000
const DEFAULT_POLL_MS = 100

function isElementVisible(el: Element): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const style = window.getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false
  }
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  const { innerWidth, innerHeight } = window
  const inViewport =
    rect.right >= -VIEWPORT_PADDING &&
    rect.left <= innerWidth + VIEWPORT_PADDING &&
    rect.bottom >= -VIEWPORT_PADDING &&
    rect.top <= innerHeight + VIEWPORT_PADDING
  return inViewport
}

/**
 * Из нескольких элементов с одним data-tour выбирает первый видимый.
 * Защита от дубликатов: desktop и mobile sidebar оба в DOM, но виден только один.
 */
export function pickVisibleElement(selector: string): Element | null {
  const elements = document.querySelectorAll(selector)
  for (let i = 0; i < elements.length; i++) {
    if (isElementVisible(elements[i])) return elements[i]
  }
  return null
}

export interface WaitForTourTargetOptions {
  timeoutMs?: number
  pollMs?: number
  /** Использовать pickVisibleElement вместо querySelector (при дубликатах) */
  pickVisible?: boolean
}

/**
 * Ожидает, пока target станет видимым: существует, имеет размеры, в viewport, не display:none.
 */
export function waitForTourTarget(
  selector: string,
  options: WaitForTourTargetOptions = {}
): Promise<Element> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, pollMs = DEFAULT_POLL_MS, pickVisible = true } = options

  return new Promise((resolve, reject) => {
    const start = Date.now()

    const check = (): Element | null => {
      const el = pickVisible ? pickVisibleElement(selector) : document.querySelector(selector)
      if (el && isElementVisible(el)) return el
      return null
    }

    const run = () => {
      const el = check()
      if (el) {
        resolve(el)
        return
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`waitForTourTarget: timeout waiting for ${selector}`))
        return
      }
      setTimeout(run, pollMs)
    }

    run()
  })
}
