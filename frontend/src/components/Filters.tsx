import { Search } from 'lucide-react'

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
  return (
    <div className="filters">
      <label className="search">
        <Search size={16} aria-hidden />
        <input type="search" value={query} placeholder={placeholder} onChange={(e) => onQuery(e.target.value)} />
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
