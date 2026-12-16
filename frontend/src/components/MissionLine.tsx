import { RefreshCw, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, SaveProgress } from '../api'
import { missions } from '../missions'

/** 오늘 하면 좋은 일 하나와, 다음 추천을 보는 버튼. */
export default function MissionLine({ base, catalog, progress, farmer }: {
  base: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}) {
  const list = missions(catalog, progress, farmer)
  // 실시간으로 갱신돼도 읽고 있던 것이 바뀌지 않도록 id로 기억한다.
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
