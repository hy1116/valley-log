import { Heart } from 'lucide-react'
import type { Friendship } from '../api'
import { isMaxed } from '../friendship'

interface Props {
  friendships: Friendship[]
  marriageable: Set<string>
  highlightIds: Set<string>
}

export default function FriendshipList({ friendships, marriageable, highlightIds }: Props) {
  if (friendships.length === 0) return <p className="empty">조건에 맞는 주민이 없어요.</p>
  return (
    <ul className="friend-list">
      {friendships.map((f) => (
        <li key={f.villagerId} className={`friend${isMaxed(f) ? ' done' : ''}${highlightIds.has(f.villagerId) ? ' flash' : ''}`}>
          <div className="friend-name">
            <span>{f.name}</span>
            {marriageable.has(f.villagerId) && <span className="tag">연애 가능</span>}
          </div>
          <div className="hearts" aria-label={`${f.hearts} / ${f.maxHearts} 하트`}>
            {Array.from({ length: Math.max(f.maxHearts, f.hearts) }, (_, i) => (
              <Heart key={i} size={14} className={i < f.hearts ? 'heart full' : 'heart'} />
            ))}
          </div>
          <div className="friend-points">
            {f.hearts}/{f.maxHearts}
            <span className="muted"> · {f.points.toLocaleString('ko-KR')}pt</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
