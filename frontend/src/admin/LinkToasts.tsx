import { Sprout, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

interface LinkedFarm { id: string; name: string | null }

const EVERY_MS = 15_000
/** Asks a little further back than the last answer: a farm can be saved just after its time was taken. */
const OVERLAP_MS = 10_000

/** Tells about farms whose game connected for the first time while this page is open. They stay until closed. */
export default function LinkToasts({ onLinked, onShow }: { onLinked: () => void; onShow: () => void }) {
  const [farms, setFarms] = useState<LinkedFarm[]>([])
  const linked = useRef(onLinked)
  useEffect(() => { linked.current = onLinked })

  useEffect(() => {
    let stopped = false
    let timer: number | undefined
    let after: string | null = null
    const seen = new Set<string>()
    async function ask() {
      try {
        const response = await fetch(`/api/admin/links${after ? `?after=${encodeURIComponent(after)}` : ''}`)
        if (response.ok && !stopped) {
          const body = await response.json() as { now: string; farms: LinkedFarm[] }
          const fresh = body.farms.filter((f) => !seen.has(f.id))
          fresh.forEach((f) => seen.add(f.id))
          after = new Date(Date.parse(body.now) - OVERLAP_MS).toISOString()
          if (fresh.length > 0) {
            setFarms((shown) => [...fresh.reverse(), ...shown])
            linked.current()
          }
        }
      } catch {
        // Offline, or the server is restarting: the next time asks from the same moment.
      }
      if (!stopped) timer = window.setTimeout(ask, EVERY_MS)
    }
    void ask()
    return () => { stopped = true; window.clearTimeout(timer) }
  }, [])

  const close = (id: string) => setFarms((shown) => shown.filter((f) => f.id !== id))
  return (
    <div className="admin-toasts" role="status">
      {farms.slice(0, 4).map((f) => (
        <div key={f.id} className="card admin-toast">
          <Sprout size={18} />
          <div>
            <strong>새 농장이 연동됐어요</strong>
            <span className="muted small">{f.name ?? '이름 없는 농장'} <span className="mono">{f.id.slice(0, 8)}</span></span>
          </div>
          <button type="button" className="btn" onClick={() => { close(f.id); onShow() }}>보기</button>
          <button type="button" className="btn icon" aria-label="알림 닫기" onClick={() => close(f.id)}><X size={16} /></button>
        </div>
      ))}
      {farms.length > 4 && (
        <div className="card admin-toast"><div>외 {farms.length - 4}개 농장</div><button type="button" className="btn" onClick={() => setFarms([])}>모두 닫기</button></div>
      )}
    </div>
  )
}
