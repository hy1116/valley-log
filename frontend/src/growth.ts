import type { Catalog, FarmHistory, GameDate, HistoryDay, HistoryFarmer, SaveProgress } from './api'
import { bundleName } from './bundles'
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
  /** Days since the record before; 1 when none is missing, null for the first. */
  since: number | null
}

/** Days the farmer was on the farm: friends can join later. */
export function growthDays(history: FarmHistory, farmerId: number): GrowthDay[] {
  const days: GrowthDay[] = []
  for (const { farmers, ...day } of history.days) {
    const farmer = farmers.find((f) => f.uniqueId === farmerId)
    if (farmer) days.push({ ...day, farmer, since: days.length > 0 ? day.day - days[days.length - 1].day : null })
  }
  return days
}

/** Collection entries filled since the record before. */
export function newEntries({ farmer, newMuseum }: GrowthDay) {
  return farmer.newFish.length + farmer.newCooking.length + farmer.newCrafting.length + farmer.newShipping.length + newMuseum.length
}

const SKILL_NAMES: Record<string, string> = { farming: '농사', fishing: '낚시', foraging: '채집', mining: '채광', combat: '전투' }

export interface JournalLine {
  label: string
  items: { name: string; path?: string }[]
}

/** What changed on a day, in words. Empty for the first record: there is nothing to compare it with. */
export function journal(day: GrowthDay, catalog: Catalog, progress: SaveProgress): JournalLine[] {
  const { farmer } = day
  if (farmer.first) return []
  const details = catalog.details
  const named = (section: string, ids: string[], names: Record<string, { nameKo: string } | undefined>) =>
    ids.map((id) => ({ name: names[id]?.nameKo ?? details.items[id] ?? id, path: `/${section}/${encodeURIComponent(id)}` }))
  const bundles = new Map((progress.communityCenter?.rooms ?? []).flatMap((r) => r.bundles).map((b) => [b.index, bundleName(catalog, b)]))
  return [
    { label: '기술 레벨 업', items: Object.entries(farmer.newLevels).map(([skill, level]) => ({ name: `${SKILL_NAMES[skill] ?? skill} ${level}` })) },
    { label: '꾸러미 완료', items: day.newBundles.map((index) => ({ name: bundles.get(index) ?? '꾸러미', path: '/bundles' })) },
    { label: '새 물고기', items: named('fish', farmer.newFish, details.fish) },
    { label: '새 요리', items: named('cooking', farmer.newCooking, details.cooking) },
    { label: '새 제작품', items: named('crafting', farmer.newCrafting, details.crafting) },
    { label: '첫 출하', items: named('shipping', farmer.newShipping, details.shipping) },
    { label: '박물관 기증', items: named('museum', day.newMuseum, details.museum) },
    {
      label: '하트 변화',
      items: Object.entries(farmer.heartChanges).map(([id, hearts]) => ({
        name: `${details.villagers[id]?.nameKo ?? id} ${hearts}하트`,
        path: `/friends/${encodeURIComponent(id)}`,
      })),
    },
  ].filter((line) => line.items.length > 0)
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
