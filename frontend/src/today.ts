import type { Catalog, FishDetails, GameDate, SaveProgress, SeasonId, Weather } from './api'

const SEASON_ORDER = ['spring', 'summer', 'fall', 'winter']
const DAYS_PER_SEASON = 28
const DAYS_PER_YEAR = DAYS_PER_SEASON * 4

export const WEATHER_LABELS: Record<Weather, string> = {
  sunny: '맑음',
  rainy: '비',
  greenRain: '초록 비',
  stormy: '폭풍',
  snowy: '눈',
  windy: '바람',
}

/** Whether rain-only fish bite: storms and green rain count as rain. */
function isRainy(weather: Weather) {
  return weather === 'rainy' || weather === 'stormy' || weather === 'greenRain'
}

/** 1400 → "오후 2시"; the game day runs to 2600 (2am). */
export function formatGameTime(time: number) {
  const hour = Math.floor(time / 100) % 24
  const minute = time % 100
  const label = hour === 0 ? '밤 12시' : hour < 6 ? `새벽 ${hour}시` : hour < 12 ? `오전 ${hour}시` : hour === 12 ? '낮 12시' : `오후 ${hour - 12}시`
  return minute ? `${label} ${minute}분` : label
}

/** "06:00–19:00" → [600, 1900]; ranges past midnight end above 2400. */
function parseRange(range: string): [number, number] | null {
  const match = range.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/)
  if (!match) return null
  const start = Number(match[1]) * 100 + Number(match[2])
  let end = Number(match[3]) * 100 + Number(match[4])
  if (end <= start) end += 2400
  return [start, end]
}

export interface Conditions {
  season: string
  weather: Weather | null
  /** Unknown for save imports: then time is not checked. */
  time: number | null
}

export function conditionsOf(progress: SaveProgress): Conditions {
  return { season: progress.date.season, weather: progress.weather ?? null, time: progress.timeOfDay ?? null }
}

/**
 * Whether a fish can bite now, by season, weather and time. Crab pot catches only need the right water.
 * Unknown weather or time is not held against a fish.
 */
export function catchableNow(d: FishDetails | undefined, c: Conditions) {
  if (!d) return false
  if (d.crabPot) return true
  if (d.seasons && d.seasons.length > 0 && !d.seasons.includes(c.season as SeasonId)) return false
  if (c.weather && d.weather === 'rainy' && !isRainy(c.weather)) return false
  if (c.weather && d.weather === 'sunny' && isRainy(c.weather)) return false
  if (c.time != null && d.times && d.times.length > 0) {
    const ranges = d.times.map(parseRange).filter((r): r is [number, number] => r != null)
    if (ranges.length > 0 && !ranges.some(([start, end]) => c.time! >= start && c.time! < end)) return false
  }
  return true
}

function dayOfYear(season: string, day: number) {
  return Math.max(0, SEASON_ORDER.indexOf(season)) * DAYS_PER_SEASON + day - 1
}

export interface UpcomingBirthday {
  villagerId: string
  name: string
  season: string
  day: number
  /** 0 is today. */
  inDays: number
}

/** Villagers whose birthday is within {@code days} days from today, soonest first. */
export function upcomingBirthdays(catalog: Catalog, date: GameDate, days = 7): UpcomingBirthday[] {
  const today = dayOfYear(date.season, date.day)
  return catalog.villagers
    .flatMap((v) => {
      const b = catalog.details.villagers[v.id]?.birthday
      if (!b) return []
      const inDays = (dayOfYear(b.season, b.day) - today + DAYS_PER_YEAR) % DAYS_PER_YEAR
      return inDays <= days
        ? [{ villagerId: v.id, name: catalog.details.villagers[v.id]?.nameKo ?? v.name, season: b.season, day: b.day, inDays }]
        : []
    })
    .sort((a, b) => a.inDays - b.inDays)
}
