import type { Friendship, Villager } from '../api'
import { isMaxed } from '../friendship'

interface Props {
  friendships: Friendship[]
  villagers: Villager[]
  onlyMissing: boolean
  highlightIds: Set<string>
}

export default function FriendshipList({ friendships, villagers, onlyMissing, highlightIds }: Props) {
  const marriageable = new Set(villagers.filter((v) => v.marriageable).map((v) => v.id))
  const visible = onlyMissing ? friendships.filter((f) => !isMaxed(f)) : friendships
  if (visible.length === 0) {
    return <p className="empty">모든 주민과 최고 하트예요! 💖</p>
  }
  return (
    <ul className="friendships">
      {visible.map((f) => (
        <li key={f.villagerId} className={`friend${isMaxed(f) ? ' maxed' : ''}${highlightIds.has(f.villagerId) ? ' just-done' : ''}`}>
          <span className="friend-name">
            {f.name}
            {marriageable.has(f.villagerId) && <span className="badge">연애</span>}
          </span>
          <span className="hearts" aria-label={`${f.hearts} / ${f.maxHearts} 하트`}>
            {Array.from({ length: Math.max(f.maxHearts, f.hearts) }, (_, i) => (
              <span key={i} className={i < f.hearts ? 'heart full' : 'heart'}>♥</span>
            ))}
          </span>
          <span className="friend-points">{f.points.toLocaleString('ko-KR')}pt</span>
        </li>
      ))}
    </ul>
  )
}
