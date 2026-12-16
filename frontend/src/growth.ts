import type { FarmHistory, GameDate, HistoryDay, HistoryFarmer } from './api'
import { DAYS_PER_SEASON, SEASON_ORDER } from './crops'

export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASON_ORDER.length

/** Days since spring 1 of year 1, as the server counts them. */
export function dayIndex(date: GameDate) {
  return (date.year - 1) * DAYS_PER_YEAR + Math.max(0, (SEASON_ORDER as string[]).indexOf(date.season)) * DAYS_PER_SEASON + date.day - 1
}

export function dateOf(index: number): GameDate {
  return {
    year: Math.floor(index / DAYS_PER_YEAR) + 1,
    season: SEASON_ORDER[Math.floor((index % DAYS_PER_YEAR) / DAYS_PER_SEASON)],
    day: (index % DAYS_PER_SEASON) + 1,
  }
}

/** A recorded day as one farmer saw it. */
export interface GrowthDay extends Omit<HistoryDay, 'farmers'> {
  farmer: HistoryFarmer
}

/** Days the farmer was on the farm: friends can join later. */
export function growthDays(history: FarmHistory, farmerId: number): GrowthDay[] {
  const days: GrowthDay[] = []
  for (const { farmers, ...day } of history.days) {
    const farmer = farmers.find((f) => f.uniqueId === farmerId)
    if (farmer) days.push({ ...day, farmer })
  }
  return days
}

/** One villager's hearts on each recorded day. */
export function heartSeries(days: GrowthDay[], villagerId: string) {
  let hearts = 0
  return days.map((day) => {
    hearts = day.farmer.heartChanges[villagerId] ?? (day.farmer.first ? 0 : hearts)
    return { x: day.day, y: hearts }
  })
}

/** 12,345 → "1.2만". */
export function compactNumber(n: number) {
  const short = (value: number) => value.toLocaleString('ko-KR', { maximumFractionDigits: value < 10 ? 1 : 0 })
  if (n >= 1e8) return `${short(n / 1e8)}억`
  if (n >= 1e4) return `${short(n / 1e4)}만`
  return n.toLocaleString('ko-KR')
}
