import { useEffect, useState } from 'react'

/** 링크를 공유한다. 시스템 공유 창이 있으면(휴대폰) 그것을, 없으면 클립보드를 쓴다. {@code copied}는 복사한 뒤 잠깐 true다. */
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
        if ((err as Error).name === 'AbortError') return // 공유 창을 닫음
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
