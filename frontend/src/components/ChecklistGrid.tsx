export interface ChecklistItem {
  id: string
  name: string
  badge?: string
}

interface Props {
  items: ChecklistItem[]
  doneIds: Set<string>
  highlightIds: Set<string>
  onlyMissing: boolean
}

export default function ChecklistGrid({ items, doneIds, highlightIds, onlyMissing }: Props) {
  const visible = onlyMissing ? items.filter((item) => !doneIds.has(item.id)) : items
  if (visible.length === 0) {
    return <p className="empty">모두 완료했어요! 🎉</p>
  }
  return (
    <ul className="checklist">
      {visible.map((item) => {
        const done = doneIds.has(item.id)
        const classes = ['check-item', done ? 'done' : 'missing', highlightIds.has(item.id) ? 'just-done' : '']
        return (
          <li key={item.id} className={classes.join(' ')} title={done ? '완료' : '미완료'}>
            <span className="check-mark" aria-hidden>{done ? '✓' : ''}</span>
            <span className="check-name">{item.name}</span>
            {item.badge && <span className="badge">{item.badge}</span>}
          </li>
        )
      })}
    </ul>
  )
}
