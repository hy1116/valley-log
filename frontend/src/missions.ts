import type { Catalog, FarmerProgress, FishDetails, SaveProgress, SeasonId } from './api'
import { bundleName } from './bundles'
import { DAYS_PER_SEASON, SEASON_ORDER } from './crops'
import { SEASONS } from './format'
import { canFillBundleSlot, fillable, ownedCount } from './owned'
import { catchableNow, conditionsOf, upcomingBirthdays } from './today'

/** Something worth doing today, in one line. */
export interface Mission {
  id: string
  text: string
  /** Why, or how. */
  detail?: string
  /** Page under the farm. */
  path: string
}

/** Festivals by season and day; `end` is the last hour one can enter. */
const FESTIVALS: { season: SeasonId; from: number; to: number; name: string; place: string; end: number }[] = [
  { season: 'spring', from: 13, to: 13, name: '달걀 축제', place: '마을, 오전 9시~오후 2시', end: 1400 },
  { season: 'spring', from: 15, to: 17, name: '사막 축제', place: '칼리코 사막, 오전 10시부터 (버스 필요)', end: 2600 },
  { season: 'spring', from: 24, to: 24, name: '봄꽃 무도회', place: '잉걸불 수액 숲, 오전 9시~오후 2시', end: 1400 },
  { season: 'summer', from: 11, to: 11, name: '루아우', place: '해변, 오전 9시~오후 2시', end: 1400 },
  { season: 'summer', from: 20, to: 21, name: '송어 시합', place: '잉걸불 수액 숲', end: 2600 },
  { season: 'summer', from: 28, to: 28, name: '달빛 해파리의 춤', place: '해변, 밤 10시부터', end: 2400 },
  { season: 'fall', from: 16, to: 16, name: '스타듀 밸리 품평회', place: '마을, 오전 9시~오후 3시', end: 1500 },
  { season: 'fall', from: 27, to: 27, name: '영령의 전야제', place: '마을, 밤 10시부터', end: 2350 },
  { season: 'winter', from: 8, to: 8, name: '얼음 축제', place: '잉걸불 수액 숲, 오전 9시~오후 2시', end: 1400 },
  { season: 'winter', from: 12, to: 13, name: '오징어 축제', place: '해변', end: 2600 },
  { season: 'winter', from: 15, to: 17, name: '야시장', place: '해변, 오후 5시부터', end: 2600 },
  { season: 'winter', from: 25, to: 25, name: '겨울 별의 만찬', place: '마을, 오전 9시~오후 2시', end: 1400 },
]
const FAIR_DAY = 16

/** Days before the end of a season when its fish become urgent. */
const LAST_DAYS = 7
/** Points short of the next heart that a gift or two makes up for. */
const NEARLY_A_HEART = 80
const POINTS_PER_HEART = 250

/** It does not rain in winter, so rain-only fish do not bite then. */
function bitingSeasons(d: FishDetails): string[] {
  const seasons = d.seasons && d.seasons.length > 0 ? d.seasons : SEASON_ORDER
  return d.weather === 'rainy' ? seasons.filter((s) => s !== 'winter') : seasons
}

/** What is worth doing today, most pressing first. */
export function missions(catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress): Mission[] {
  const list: Mission[] = []
  const { date, itemsOwned: owned } = progress
  const details = catalog.details
  const conditions = conditionsOf(progress)
  const time = conditions.time ?? 600
  const raining = conditions.weather === 'rainy' || conditions.weather === 'stormy' || conditions.weather === 'greenRain'
  const daysLeft = DAYS_PER_SEASON - date.day
  const season = SEASONS[date.season] ?? date.season

  const ready = (progress.crops ?? []).filter((c) => !c.dead && c.daysToHarvest === 0)
  const tiles = (crops: { tiles: number }[]) => crops.reduce((sum, c) => sum + c.tiles, 0)
  const outdoors = ready.filter((c) => c.location === 'Farm')
  if (daysLeft === 0 && outdoors.length > 0) {
    list.push({ id: 'last-harvest', text: `다 자란 작물 ${tiles(outdoors)}칸을 오늘 수확하세요`, detail: `${season} 마지막 날이라 내일이면 시들 수 있어요`, path: '/farming' })
  }

  const names = new Map(Object.entries(details.items).map(([id, name]) => [name, id]))
  for (const b of upcomingBirthdays(catalog, date, 0)) {
    const loves = details.villagers[b.villagerId]?.loves ?? []
    const held = loves.find((name) => names.has(name) && ownedCount(owned, names.get(name)!) > 0)
    list.push({
      id: `birthday-${b.villagerId}`,
      text: `오늘은 ${b.name}의 생일이에요`,
      detail: held ? `가지고 있는 선물: ${held}` : loves.length > 0 ? `좋은 선물: ${loves.slice(0, 2).join(', ')}` : undefined,
      path: `/friends/${b.villagerId}`,
    })
  }

  const festival = FESTIVALS.find((f) => f.season === date.season && date.day >= f.from && date.day <= f.to && time < f.end)
  if (festival) list.push({ id: 'festival', text: `오늘은 ${festival.name} 날이에요`, detail: festival.place, path: '/guides' })
  if (date.season === 'fall' && date.day < FAIR_DAY && date.day >= FAIR_DAY - 3) {
    list.push({ id: 'fair', text: '품평회에 전시할 물건 9개를 준비하세요', detail: `가을 ${FAIR_DAY}일 · D-${FAIR_DAY - date.day}`, path: '/guides' })
  }

  const caught = new Set(farmer.fish.completedIds)
  const wanted = catalog.fish
    .filter((f) => f.type !== 'LEGENDARY_FAMILY' && f.type !== 'CRAB_POT' && !caught.has(f.id))
    .flatMap((f) => (details.fish[f.id] ? [{ id: f.id, d: details.fish[f.id] }] : []))
    .filter(({ d }) => (d.minFishingLevel ?? 0) <= (farmer.skills?.fishing.level ?? 10) && catchableNow(d, conditions))
  const nextSeason = SEASON_ORDER[((SEASON_ORDER as string[]).indexOf(date.season) + 1) % SEASON_ORDER.length]
  const leaving = wanted.filter(({ d }) => bitingSeasons(d).includes(date.season) && !bitingSeasons(d).includes(nextSeason))
  if (daysLeft <= LAST_DAYS && leaving.length > 0) {
    const { id, d } = leaving[0]
    list.push({
      id: `last-fish-${id}`,
      text: `${season}이 가기 전에 ${d.nameKo} 낚기`,
      detail: `${daysLeft === 0 ? '오늘이 마지막 날' : `${daysLeft}일 남음`}${leaving.length > 1 ? ` · 다른 물고기 ${leaving.length - 1}마리도 곧 끝나요` : ''}`,
      path: `/fish/${id}`,
    })
  }

  const bundles = (progress.communityCenter?.joja ? [] : progress.communityCenter?.rooms ?? [])
    .flatMap((r) => r.bundles)
    .filter((b) => !b.complete)
  const missing = (b: (typeof bundles)[number]) => b.required - b.donated
  const finishable = bundles.find((b) => b.items.filter((i) => canFillBundleSlot(owned, i)).length >= missing(b))
  if (finishable) {
    list.push({ id: 'finish-bundle', text: `'${bundleName(catalog, finishable)}' 꾸러미를 완성할 수 있어요`, detail: '필요한 재료를 모두 가지고 있어요', path: '/bundles?owned=1' })
  }

  const rainFish = raining ? wanted.filter(({ d }) => d.weather === 'rainy') : []
  if (rainFish.length > 0) {
    list.push({ id: 'rain-fish', text: `비 오는 날에만 나오는 ${rainFish[0].d.nameKo} 낚기`, detail: rainFish[0].d.locations[0]?.name, path: `/fish/${rainFish[0].id}` })
  }

  const fill = owned ? fillable(catalog, progress, farmer, owned) : null
  if (fill && fill.museum.length > 0) {
    list.push({ id: 'museum', text: `박물관에 새 유물·광물 ${fill.museum.length}개 기증하기`, detail: '소지품과 상자에 있어요', path: '/museum?owned=1&status=missing' })
  }

  if (ready.length > 0 && daysLeft > 0) {
    list.push({ id: 'harvest', text: `다 자란 작물 ${tiles(ready)}칸 수확하기`, path: '/farming' })
  }

  const almost = bundles.find((b) => b !== finishable && missing(b) === 1 && b.items.some((i) => !i.donated && i.id !== '-1'))
  if (almost) {
    const item = almost.items.find((i) => !i.donated && i.id !== '-1')!
    const name = details.items[item.id] ?? details.bundleItems[item.id]?.nameKo ?? item.name ?? '재료'
    list.push({ id: 'almost-bundle', text: `'${bundleName(catalog, almost)}' 꾸러미까지 하나 남았어요`, detail: `예: ${name}${item.count > 1 ? ` ${item.count}개` : ''}`, path: '/bundles?status=missing' })
  }

  if (fill && fill.shipping.length > 0) {
    list.push({ id: 'shipping', text: `아직 안 팔아 본 물건 ${fill.shipping.length}종 출하하기`, detail: '소지품과 상자에 있어요', path: '/shipping?owned=1&status=missing' })
  }

  const close = farmer.friendships
    .filter((f) => f.points > 0 && f.hearts < f.maxHearts && POINTS_PER_HEART - (f.points % POINTS_PER_HEART) <= NEARLY_A_HEART)
    .sort((a, b) => b.points % POINTS_PER_HEART - (a.points % POINTS_PER_HEART))[0]
  if (close) {
    const name = details.villagers[close.villagerId]?.nameKo ?? close.name
    list.push({ id: 'heart', text: `${name}의 하트 하나가 곧 차요`, detail: `${POINTS_PER_HEART - (close.points % POINTS_PER_HEART)}점 남음 · 선물이나 대화`, path: `/friends/${close.villagerId}` })
  }

  const cooked = new Set(farmer.cooking.cooked.completedIds)
  const dish = farmer.cooking.knownIds.find((id) => !cooked.has(id))
  if (dish && details.cooking[dish]) {
    const ingredients = details.cooking[dish].ingredients.map((i) => i.name).join(', ')
    list.push({ id: 'cook', text: `배워 둔 요리 만들어 보기: ${details.cooking[dish].nameKo}`, detail: ingredients && `재료: ${ingredients}`, path: `/cooking/${dish}` })
  }

  if (wanted.length > 0) {
    list.push({ id: 'fish', text: `아직 못 잡은 ${wanted[0].d.nameKo} 낚기`, detail: wanted[0].d.locations[0]?.name, path: '/fish?now=1&status=missing' })
  }
  return list
}
