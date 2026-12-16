import { useEffect, useState } from 'react'

/** Shares a link: the system share sheet where there is one (phones), else the clipboard. {@code copied} is true for a moment after. */
export function useShare() {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function share(title: string, url: string) {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url })
        return
      } catch (err) {
        if ((err as Error).name === 'AbortError') return // closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt('이 링크를 복사하세요', url)
    }
  }

  return { copied, share }
}
