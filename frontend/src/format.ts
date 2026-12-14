import type { GameDate } from './api'

export const SEASONS: Record<string, string> = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' }

/** "봄·가을", or "사계절" for all four. */
export function formatSeasons(seasons: string[] | undefined) {
  if (!seasons || seasons.length === 0 || seasons.length === 4) return '사계절'
  return seasons.map((s) => SEASONS[s] ?? s).join('·')
}

/** 0.005 -> "0.5%". */
export function formatChance(chance: number) {
  return `${Number((chance * 100).toFixed(2))}%`
}

export function formatGameDate(date: GameDate) {
  return `${date.year}년차 ${SEASONS[date.season] ?? date.season} ${date.day}일`
}

export function formatGold(amount: number) {
  return `${amount.toLocaleString('ko-KR')}g`
}

export function formatAgo(iso: string | null, now: number) {
  if (!iso) return '아직 없음'
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (seconds < 10) return '방금'
  if (seconds < 60) return `${seconds}초 전`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}시간 전`
  return new Date(iso).toLocaleString('ko-KR')
}

export function percent(done: number, total: number) {
  return total === 0 ? 0 : Math.round((done / total) * 100)
}
