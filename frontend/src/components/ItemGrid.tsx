import { Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import ListImage, { ImageCredit } from './ListImage'

export interface Item {
  id: string
  name: string
  badge?: string
}

interface Props {
  items: Item[]
  doneIds: Set<string>
  highlightIds: Set<string>
  /** 시작했지만 끝내지 않은 상태(예: 레시피는 배웠지만 요리한 적 없음)와 그 라벨. */
  partial?: { ids: Set<string>; label: string }
  /** 지금 바로 만들 수 있는 상태와 그 라벨. 부분 완료 라벨 대신 보여 준다. */
  ready?: { ids: Set<string>; label: string }
  /** 아이템 상세 페이지의 경로. 없으면(다른 모드의 아이템) 누를 수 없다. */
  linkTo?: (id: string) => string
  /** 아이템 이미지의 경로. */
  imageOf: (id: string) => string
}

export default function ItemGrid({ items, doneIds, highlightIds, partial, ready, linkTo, imageOf }: Props) {
  const [hasImages, setHasImages] = useState(false)
  if (items.length === 0) return <p className="empty">조건에 맞는 항목이 없어요.</p>
  return (
    <>
      <ul className="item-grid">
        {items.map((item) => {
          const done = doneIds.has(item.id)
          const isPartial = !done && partial?.ids.has(item.id)
          const isReady = ready?.ids.has(item.id)
          const note = [item.badge, isReady ? ready!.label : isPartial && partial!.label].filter(Boolean).join(' · ')
          const className = `item${done ? ' done' : ''}${isPartial ? ' partial' : ''}${highlightIds.has(item.id) ? ' flash' : ''}`
          const content = (
            <>
              <span className="item-check" aria-label={done ? '완료' : '미완료'}>
                {done && <Check size={12} strokeWidth={3} />}
              </span>
              <ListImage src={imageOf(item.id)} onLoad={() => setHasImages(true)} />
              <span className="item-text">
                <span className="item-name">{item.name}</span>
                {note && <span className={`item-note${isReady ? ' ready' : ''}`}>{note}</span>}
              </span>
            </>
          )
          return (
            <li key={item.id}>
              {linkTo ? <Link to={linkTo(item.id)} className={className}>{content}</Link> : <div className={className}>{content}</div>}
            </li>
          )
        })}
      </ul>
      {hasImages && <ImageCredit />}
    </>
  )
}
