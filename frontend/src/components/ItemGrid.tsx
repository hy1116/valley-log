import { Check } from 'lucide-react'
import { Link } from 'react-router'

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
  /** Path of an item's detail page. */
  linkTo: (id: string) => string
}

export default function ItemGrid({ items, doneIds, highlightIds, partial, linkTo }: Props) {
  if (items.length === 0) return <p className="empty">조건에 맞는 항목이 없어요.</p>
  return (
    <ul className="item-grid">
      {items.map((item) => {
        const done = doneIds.has(item.id)
        const isPartial = !done && partial?.ids.has(item.id)
        return (
          <li key={item.id}>
            <Link
              to={linkTo(item.id)}
              className={`item${done ? ' done' : ''}${isPartial ? ' partial' : ''}${highlightIds.has(item.id) ? ' flash' : ''}`}
            >
              <span className="item-check" aria-label={done ? '완료' : '미완료'}>
                {done && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="item-name">{item.name}</span>
              {item.badge && <span className="tag">{item.badge}</span>}
              {isPartial && <span className="tag">{partial!.label}</span>}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
