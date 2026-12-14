export type StatusFilter = 'all' | 'missing' | 'done'

export const STATUS_FILTERS: StatusFilter[] = ['all', 'missing', 'done']

/** Case- and space-insensitive, so "무지개 송어" finds 무지개송어. */
function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, '')
}

/** Whether an entry passes the filters; the query matches any of its names (Korean or English). */
export function matches(names: (string | null | undefined)[], done: boolean, query: string, status: StatusFilter) {
  if (status === 'missing' && done) return false
  if (status === 'done' && !done) return false
  const q = normalize(query)
  return q === '' || names.some((name) => name != null && normalize(name).includes(q))
}
