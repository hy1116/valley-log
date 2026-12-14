import { Check } from 'lucide-react'

export interface Item {
  id: string
  name: string
  badge?: string
}

interface Props {
  items: Item[]
  doneIds: Set<string>
  highlightIds: Set<string>
}

export default function ItemGrid({ items, doneIds, highlightIds }: Props) {
  if (items.length === 0) return <p className="empty">조건에 맞는 항목이 없어요.</p>
  return (
    <ul className="item-grid">
      {items.map((item) => {
        const done = doneIds.has(item.id)
        return (
          <li key={item.id} className={`item${done ? ' done' : ''}${highlightIds.has(item.id) ? ' flash' : ''}`}>
            <span className="item-check" aria-label={done ? '완료' : '미완료'}>
              {done && <Check size={12} strokeWidth={3} />}
            </span>
            <span className="item-name">{item.name}</span>
            {item.badge && <span className="tag">{item.badge}</span>}
          </li>
        )
      })}
    </ul>
  )
}
