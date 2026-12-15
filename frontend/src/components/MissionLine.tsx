import { RefreshCw, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, SaveProgress } from '../api'
import { missions } from '../missions'

/** One thing worth doing today, with a button for the next idea. */
export default function MissionLine({ base, catalog, progress, farmer }: {
  base: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}) {
  const list = missions(catalog, progress, farmer)
  // By id, so a live update does not swap the one being read.
  const [shown, setShown] = useState<string | null>(null)
  if (list.length === 0) return null
  const index = Math.max(0, list.findIndex((m) => m.id === shown))
  const mission = list[index]
  return (
    <div className="card mission">
      <span className="icon-box"><Target size={18} /></span>
      <Link to={base + mission.path} className="mission-text">
        <span className="muted small">오늘의 추천</span>
        <strong>{mission.text}</strong>
        {mission.detail && <span className="muted small">{mission.detail}</span>}
      </Link>
      {list.length > 1 && (
        <button type="button" className="btn icon" aria-label="다른 추천 보기" title={`다른 추천 보기 (${index + 1}/${list.length})`}
          onClick={() => setShown(list[(index + 1) % list.length].id)}>
          <RefreshCw size={16} />
        </button>
      )}
    </div>
  )
}
