export type StatusFilter = 'all' | 'missing' | 'done'

export const STATUS_FILTERS: StatusFilter[] = ['all', 'missing', 'done']

/** 대소문자와 띄어쓰기를 무시해서 "무지개 송어"로도 무지개송어를 찾는다. */
function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, '')
}

/** 항목이 필터에 맞는지 본다. 검색어는 한국어나 영어 이름 중 하나와 맞으면 된다. */
export function matches(names: (string | null | undefined)[], done: boolean, query: string, status: StatusFilter) {
  if (status === 'missing' && done) return false
  if (status === 'done' && !done) return false
  const q = normalize(query)
  return q === '' || names.some((name) => name != null && normalize(name).includes(q))
}
