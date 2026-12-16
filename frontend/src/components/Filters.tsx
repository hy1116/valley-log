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
  // 검색어는 URL에 있고, URL은 키를 누른 조금 뒤에 바뀐다. 입력칸을 URL에 바로 묶으면 조합 중에 값이 되돌아가
  // 한글(IME) 글자가 겹쳐 입력됐다. 그래서 입력칸은 자기 글자를 따로 갖고, 처음 나타날 때만
  // URL의 값을 가져온다(예: 목록으로 돌아올 때).
  const [text, setText] = useState(query)
  // 검색어가 바깥에서 지워진 경우(메뉴의 섹션 링크가 ?q=를 뺀다). 입력 중에는 여기로 오지 않는다.
  // 입력칸이 먼저 빈 뒤에야 URL이 비기 때문이다.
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
