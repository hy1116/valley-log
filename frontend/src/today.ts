import type { Catalog, FishDetails, GameDate, SaveProgress, SeasonId, UnlockedAreas, Weather } from './api'

const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'fall', 'winter']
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

/** 비 올 때만 잡히는 물고기가 잡히는지. 폭풍과 초록 비도 비로 친다. */
function isRainy(weather: Weather) {
  return weather === 'rainy' || weather === 'stormy' || weather === 'greenRain'
}

/** 1400 → "오후 2시". 게임의 하루는 2600(새벽 2시)까지다. */
export function formatGameTime(time: number) {
  const hour = Math.floor(time / 100) % 24
  const minute = time % 100
  const label = hour === 0 ? '밤 12시' : hour < 6 ? `새벽 ${hour}시` : hour < 12 ? `오전 ${hour}시` : hour === 12 ? '낮 12시' : `오후 ${hour - 12}시`
  return minute ? `${label} ${minute}분` : label
}

/** "06:00–19:00" → [600, 1900]. 자정을 넘는 범위는 끝이 2400보다 크다. */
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
  /** 세이브를 가져왔으면 모른다. 이때는 시각을 따지지 않는다. */
  time: number | null
  /** 모르는 곳은 null. */
  areas: UnlockedAreas
}

export function conditionsOf(progress: SaveProgress): Conditions {
  return {
    season: progress.date.season,
    weather: progress.weather ?? null,
    time: progress.timeOfDay ?? null,
    areas: progress.unlockedAreas ?? { desert: null, island: null },
  }
}

/** 낚시 장소에 갈 수 있는지. 사막과 진저섬만 따지고, 모르면 null. */
function canReach(location: string, areas: UnlockedAreas): boolean | null {
  if (location.startsWith('칼리코 사막')) return areas.desert
  if (location.startsWith('진저 섬') || location === '해적의 만' || location === '화산 칼데라') return areas.island
  return true
}

/** 갈 수 있는 곳에서 이 물고기가 잡히는 계절. 사막이나 진저섬이 아직 닫혀 있으면 그곳은 뺀다. */
export function bitingSeasons(d: FishDetails, areas: UnlockedAreas): SeasonId[] {
  const usual = d.seasons && d.seasons.length > 0 ? d.seasons : SEASON_ORDER
  // 광산에서 잡히는 곳은 장소 목록이 아니라 메모에 있다. 예: 용암 장어의 "광산 100층 용암".
  if (d.locations.length === 0 || d.notes?.some((note) => note.startsWith('광산'))) return usual
  const seasons = new Set(d.locations.flatMap((l) => {
    const reachable = canReach(l.name, areas)
    if (reachable === false) return []
    return l.seasons ?? (reachable ? SEASON_ORDER : usual)
  }))
  return SEASON_ORDER.filter((s) => seasons.has(s))
}

/** 아직 갈 수 없어서 그곳의 물고기를 뺀 장소. */
export function closedAreas(areas: UnlockedAreas): string[] {
  return [...(areas.desert === false ? ['사막'] : []), ...(areas.island === false ? ['진저섬'] : [])]
}

/**
 * 갈 수 있는 장소, 계절, 날씨, 시각으로 볼 때 지금 잡히는 물고기인지. 통발로 잡는 것은 물의 종류만 맞으면 된다.
 * 날씨나 시각을 모르면 잡히는 것으로 본다.
 */
export function catchableNow(d: FishDetails | undefined, c: Conditions) {
  if (!d) return false
  if (d.crabPot) return true
  if (!bitingSeasons(d, c.areas).includes(c.season as SeasonId)) return false
  if (c.weather && d.weather === 'rainy' && !isRainy(c.weather)) return false
  if (c.weather && d.weather === 'sunny' && isRainy(c.weather)) return false
  if (c.time != null && d.times && d.times.length > 0) {
    const ranges = d.times.map(parseRange).filter((r): r is [number, number] => r != null)
    if (ranges.length > 0 && !ranges.some(([start, end]) => c.time! >= start && c.time! < end)) return false
  }
  return true
}

function dayOfYear(season: string, day: number) {
  return Math.max(0, (SEASON_ORDER as string[]).indexOf(season)) * DAYS_PER_SEASON + day - 1
}

export interface UpcomingBirthday {
  villagerId: string
  name: string
  season: string
  day: number
  /** 0이면 오늘. */
  inDays: number
}

/** 오늘부터 {@code days}일 안에 생일인 주민, 가까운 순서. */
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
