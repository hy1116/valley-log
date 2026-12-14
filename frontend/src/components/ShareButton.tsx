import { Check, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'

interface Props {
  farmId: string
  farmName: string
}

/**
 * Shares the farm dashboard link: the system share sheet where there is one (phones), else the clipboard.
 * The link only allows viewing; the ingest token that writes to the farm is never in it.
 */
export default function ShareButton({ farmId, farmName }: Props) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function share() {
    const url = `${window.location.origin}/farms/${encodeURIComponent(farmId)}`
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: `${farmName} · Valley Log`, url })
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

  return (
    <button type="button" className="btn share-btn" onClick={share} title="보기 전용 링크예요. 농장 데이터를 바꿀 수는 없어요.">
      {copied ? <><Check size={14} /> 링크 복사됨</> : <><Share2 size={14} /> 공유</>}
    </button>
  )
}
