import { useEffect } from 'react'

const APP_NAME = 'VyaparVoice'

/**
 * Keeps the browser tab title synchronized with the active route.
 */
export function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · ${APP_NAME}` : APP_NAME
  }, [pageTitle])
}
