export type StatusFilter = 'all' | 'missing' | 'done'

export function matches(name: string, done: boolean, query: string, status: StatusFilter) {
  if (status === 'missing' && done) return false
  if (status === 'done' && !done) return false
  return name.toLowerCase().includes(query.trim().toLowerCase())
}
