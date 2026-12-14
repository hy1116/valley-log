import { Search } from 'lucide-react'
import { useState } from 'react'

import type { StatusFilter } from '../filters'

const OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'missing', label: '미완료' },
  { value: 'done', label: '완료' },
]

interface Props {
  query: string
  onQuery: (q: string) => void
  status: StatusFilter
  onStatus: (s: StatusFilter) => void
  placeholder: string
}

export default function Filters({ query, onQuery, status, onStatus, placeholder }: Props) {
  // The query lives in the URL, which updates a moment after each keystroke. Bound to it directly, the input
  // was reset mid-composition and Korean (IME) input doubled letters, so the input keeps its own text and
  // takes the URL's when it mounts (e.g. coming back to a list).
  const [text, setText] = useState(query)
  // A search cleared from outside (the section's menu link drops ?q=). Typing never lands here: the URL only
  // turns empty after the input already is.
  const [seen, setSeen] = useState(query)
  if (query !== seen) {
    setSeen(query)
    if (query === '' && text !== '') setText('')
  }
  return (
    <div className="filters">
      <label className="search">
        <Search size={16} aria-hidden />
        <input
          type="search"
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value)
            onQuery(e.target.value)
          }}
        />
      </label>
      <div className="segmented" role="radiogroup" aria-label="완료 여부">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={status === o.value}
            className={status === o.value ? 'active' : ''}
            onClick={() => onStatus(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
