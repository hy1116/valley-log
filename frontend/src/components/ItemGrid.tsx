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
  /** Started but not done (e.g. recipe learned but never cooked), with its label. */
  partial?: { ids: Set<string>; label: string }
  /** Can be made right now, with its label; shown instead of the partial label. */
  ready?: { ids: Set<string>; label: string }
  /** Path of an item's detail page. */
  linkTo: (id: string) => string
  /** Path of an item's image. */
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
          return (
            <li key={item.id}>
              <Link
                to={linkTo(item.id)}
                className={`item${done ? ' done' : ''}${isPartial ? ' partial' : ''}${highlightIds.has(item.id) ? ' flash' : ''}`}
              >
                <span className="item-check" aria-label={done ? '완료' : '미완료'}>
                  {done && <Check size={12} strokeWidth={3} />}
                </span>
                <ListImage src={imageOf(item.id)} onLoad={() => setHasImages(true)} />
                <span className="item-text">
                  <span className="item-name">{item.name}</span>
                  {note && <span className={`item-note${isReady ? ' ready' : ''}`}>{note}</span>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {hasImages && <ImageCredit />}
    </>
  )
}
