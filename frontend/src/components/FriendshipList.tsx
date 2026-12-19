import { Heart } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Friendship } from '../api'
import { isMaxed } from '../friendship'
import { villagerImage } from '../itemImages'
import ListImage, { ImageCredit } from './ListImage'

interface Props {
  friendships: Friendship[]
  marriageable: Set<string>
  highlightIds: Set<string>
  /** 주민의 표시 이름. */
  nameOf: (f: Friendship) => string
  /** 주민 상세 페이지의 경로. 없으면(다른 모드의 주민) 링크와 이미지 없이 보여 준다. */
  linkTo?: (villagerId: string) => string
}

export default function FriendshipList({ friendships, marriageable, highlightIds, nameOf, linkTo }: Props) {
  const [hasImages, setHasImages] = useState(false)
  if (friendships.length === 0) return <p className="empty">조건에 맞는 주민이 없어요.</p>
  return (
    <>
      <ul className="friend-list">
        {friendships.map((f) => (
          <li key={f.villagerId}>
            <Row to={linkTo?.(f.villagerId)} className={`friend${isMaxed(f) ? ' done' : ''}${highlightIds.has(f.villagerId) ? ' flash' : ''}`}>
              <div className="friend-name">
                {linkTo && <ListImage src={villagerImage(f.villagerId)} onLoad={() => setHasImages(true)} />}
                <span>{nameOf(f)}</span>
                {marriageable.has(f.villagerId) && <span className="tag">연애 가능</span>}
              </div>
              <Hearts hearts={f.hearts} maxHearts={f.maxHearts} />
              <div className="friend-points">
                {f.hearts}/{f.maxHearts}
                <span className="muted"> · {f.points.toLocaleString('ko-KR')}pt</span>
              </div>
            </Row>
          </li>
        ))}
      </ul>
      {hasImages && <ImageCredit />}
    </>
  )
}

function Row({ to, className, children }: { to: string | undefined; className: string; children: ReactNode }) {
  return to ? <Link to={to} className={className}>{children}</Link> : <div className={className}>{children}</div>
}

export function Hearts({ hearts, maxHearts }: { hearts: number; maxHearts: number }) {
  return (
    <div className="hearts" aria-label={`${hearts} / ${maxHearts} 하트`}>
      {Array.from({ length: Math.max(maxHearts, hearts) }, (_, i) => (
        <Heart key={i} size={14} className={i < hearts ? 'heart full' : 'heart'} />
      ))}
    </div>
  )
}
