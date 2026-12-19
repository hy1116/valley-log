// 게임의 계산식(Crop.harvest, HoeDirt.applySpeedIncreases, Object.sellToStorePrice)을 따른 작물 이익 계산.
// 추가 수확과 품질은 무작위라서 결과는 기댓값(평균)이다.

import type { Catalog, Crop, FarmerProgress, PlantedCrop, SaveProgress, SeasonId } from './api'

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'fall', 'winter']
export const DAYS_PER_SEASON = 28

export type FertilizerId = 'none' | 'basic' | 'quality' | 'deluxe' | 'speed' | 'deluxeSpeed' | 'hyperSpeed'

export interface Fertilizer {
  label: string
  /** 1 기본, 2 고급, 3 디럭스(디럭스는 모든 작물을 은 이상으로 만든다). */
  quality: number
  /** 줄어드는 성장 일수의 비율. */
  speed: number
  /** 피에르의 판매가. 골드로 팔지 않으면(키의 상점) 0. */
  cost: number
}

export const FERTILIZERS: Record<FertilizerId, Fertilizer> = {
  none: { label: '없음', quality: 0, speed: 0, cost: 0 },
  basic: { label: '기본 비료', quality: 1, speed: 0, cost: 100 },
  quality: { label: '고급 비료', quality: 2, speed: 0, cost: 150 },
  deluxe: { label: '디럭스 비료', quality: 3, speed: 0, cost: 0 },
  speed: { label: '성장 촉진제 (10%)', quality: 0, speed: 0.1, cost: 100 },
  deluxeSpeed: { label: '디럭스 성장 촉진제 (25%)', quality: 0, speed: 0.25, cost: 150 },
  hyperSpeed: { label: '하이퍼 성장 촉진제 (33%)', quality: 0, speed: 0.33, cost: 0 },
}

export type SaleMode = 'raw' | 'keg' | 'jar'

export const SALE_MODES: Record<SaleMode, string> = { raw: '그대로 팔기', keg: '술통 (와인·주스)', jar: '절임통 (젤리·피클)' }

export const SHOP_NAMES: Record<string, string> = {
  SeedShop: '피에르',
  Joja: '조자마트',
  Sandy: '오아시스',
  EggFestival: '달걀 축제',
}

export interface Settings {
  season: SeasonId
  /** 씨앗을 심는 날(계절의 1~28일). */
  startDay: number
  /** 온실이나 진저섬: 모든 작물을 모든 계절에 심는다. */
  anywhere: boolean
  farmingLevel: number
  fertilizer: FertilizerId
  tiller: boolean
  agriculturist: boolean
  artisan: boolean
  sale: SaleMode
}

export interface CropResult {
  crop: Crop
  /** 비료와 농경학자를 반영한, 심은 날부터 첫 수확까지의 일수. */
  growDays: number
  harvests: number
  /** 씨앗을 사는 횟수. 다시 자라는 작물은 한 번이다. */
  plantings: number
  seedPrice: number | null
  seedShop: string | null
  /** 파는 물건. 예: "와인". 수확한 그대로 팔면 null. */
  product: string | null
  /** 한 칸에서 한 번 수확할 때의 예상 골드. */
  perHarvest: number
  profit: number
  /** 작물이 죽을 때까지 남은 날의 하루당 이익. */
  perDay: number
  /** 시작일부터 작물이 자랄 수 있는 마지막 날까지의 일수. */
  days: number
}

/**
 * 비료와 농경학자를 반영한, 첫 수확까지의 일수. 줄어든 일수는 게임과 같은 방식으로 성장 단계에 나누고
 * 게임의 float 계산을 따른다(예: 10일 × 10%는 정확히 1일을 줄인다).
 */
export function growDays(phaseDays: number[], fertilizerSpeed: number, agriculturist: boolean): number {
  const phases = [...phaseDays]
  const total = phases.reduce((a, b) => a + b, 0)
  const speed = agriculturist ? Math.fround(Math.fround(fertilizerSpeed) + Math.fround(0.1)) : Math.fround(fertilizerSpeed)
  let remove = Math.ceil(Math.fround(total * speed))
  for (let tries = 0; remove > 0 && tries < 3; tries++) {
    for (let i = 0; i < phases.length && remove > 0; i++) {
      if ((i > 0 || phases[i] > 1) && phases[i] > 0) {
        phases[i]--
        remove--
      }
    }
  }
  return phases.reduce((a, b) => a + b, 0)
}

/** 수확의 첫 아이템이 일반·은·금·이리듐이 될 확률. */
export function qualityChances(farmingLevel: number, fertilizerQuality: number): [number, number, number, number] {
  const gold = Math.min(1, 0.2 * (farmingLevel / 10) + 0.2 * fertilizerQuality * ((farmingLevel + 2) / 12) + 0.01)
  const silver = Math.min(0.75, gold * 2)
  if (fertilizerQuality >= 3) {
    const iridium = gold / 2
    const goldOnly = (1 - iridium) * gold
    return [0, 1 - iridium - goldOnly, goldOnly, iridium]
  }
  const silverOnly = (1 - gold) * silver
  return [1 - gold - silverOnly, silverOnly, gold, 0]
}

const QUALITY_MULTIPLIERS = [1, 1.25, 1.5, 2]

/** 한 번 수확할 때의 예상 개수: 최소와 최대 사이의 무작위 개수에, 되풀이되는 추가 확률을 더한다. */
export function itemsPerHarvest(crop: Crop): number {
  const chance = Math.min(0.9, crop.extraHarvestChance)
  return (crop.harvestMin + Math.max(crop.harvestMin, crop.harvestMax)) / 2 + chance / (1 - chance)
}

/** 게임의 기계 규칙에 따라 술통이나 병조림으로 만든 물건. 기계가 받지 않으면 null. */
export function artisanProduct(crop: Crop, sale: SaleMode): { name: string; price: number; artisan: boolean } | null {
  if (sale === 'keg') {
    if (crop.harvestId === '304') return { name: '페일 에일', price: 300, artisan: true }
    if (crop.harvestId === '262') return { name: '맥주', price: 200, artisan: true }
    // 콩 5개로 커피 1잔을 만든다.
    if (crop.harvestId === '433') return { name: '커피', price: 150 / 5, artisan: false }
    if (crop.category === 'fruit') return { name: '와인', price: crop.price * 3, artisan: true }
    if (crop.category === 'vegetable') return { name: '주스', price: Math.floor(crop.price * 2.25), artisan: true }
  }
  if (sale === 'jar') {
    if (crop.category === 'fruit') return { name: '젤리', price: crop.price * 2 + 50, artisan: true }
    if (crop.category === 'vegetable') return { name: '피클', price: crop.price * 2 + 50, artisan: true }
  }
  return null
}

/** 일반 품질 수확물 하나를 파는 값. 거대 작물에서 나온 것처럼 품질을 뽑지 않는 경우에 쓴다. */
export function harvestItemValue(crop: Crop, s: Settings): number {
  const product = artisanProduct(crop, s.sale)
  if (product) return Math.floor(product.price * (product.artisan && s.artisan ? 1.4 : 1))
  const bonus = s.tiller && ['vegetable', 'fruit', 'flower'].includes(crop.category) ? 1.1 : 1
  return Math.floor(crop.price * bonus)
}

/** 한 칸에서 한 번 수확할 때의 예상 골드와, 장인 물품으로 팔면 그 이름. */
export function harvestValue(crop: Crop, s: Settings): { perHarvest: number; product: string | null } {
  const items = itemsPerHarvest(crop)
  const product = artisanProduct(crop, s.sale)
  if (product) {
    return { perHarvest: items * Math.floor(product.price * (product.artisan && s.artisan ? 1.4 : 1)), product: product.name }
  }
  const bonus = s.tiller && ['vegetable', 'fruit', 'flower'].includes(crop.category) ? 1.1 : 1
  const sell = (quality: number) => Math.floor(crop.price * QUALITY_MULTIPLIERS[quality] * bonus)
  const chances = qualityChances(s.farmingLevel, FERTILIZERS[s.fertilizer].quality)
  const first = chances.reduce((sum, chance, quality) => sum + chance * sell(quality), 0)
  // 첫 아이템만 품질을 뽑고, 추가로 나온 것은 일반 품질이다.
  return { perHarvest: first + (items - 1) * sell(0), product: null }
}

/** 주어진 계절부터 작물이 밖에서 살아남는, 이어진 계절들. */
function seasonsInARow(crop: Crop, season: SeasonId): number {
  let count = 0
  for (let i = SEASON_ORDER.indexOf(season); i < SEASON_ORDER.length && crop.seasons.includes(SEASON_ORDER[i]); i++) count++
  // 겨울로 한 해가 끝나지만 봄에도 자라는 작물이면 이어진다. 기본 게임에는 그런 작물이 없다.
  return count
}

export function cheapestSeed(crop: Crop): { price: number; shop: string } | null {
  const offers = Object.entries(crop.seedPrices)
  if (offers.length === 0) return null
  const [shop, price] = offers.reduce((best, offer) => (offer[1] < best[1] ? offer : best))
  return { price, shop }
}

/** 이 계절에 밖에서 심을 수 없으면 null. */
export function cropProfit(crop: Crop, s: Settings): CropResult | null {
  const seasons = s.anywhere ? 1 : seasonsInARow(crop, s.season)
  if (seasons === 0) return null
  const fertilizer = FERTILIZERS[s.fertilizer]
  const grow = growDays(crop.phaseDays, fertilizer.speed, s.agriculturist)
  const lastDay = seasons * DAYS_PER_SEASON
  const days = Math.max(1, lastDay - s.startDay)

  let harvests: number
  let plantings: number
  if (crop.regrowDays > 0) {
    harvests = s.startDay + grow <= lastDay ? 1 + Math.floor((lastDay - s.startDay - grow) / crop.regrowDays) : 0
    plantings = harvests > 0 ? 1 : 0
  } else {
    harvests = Math.floor((lastDay - s.startDay) / grow)
    plantings = harvests
  }

  const { perHarvest, product } = harvestValue(crop, s)

  const seed = cheapestSeed(crop)
  const cost = (seed?.price ?? 0) * plantings + (harvests > 0 ? fertilizer.cost : 0)
  const profit = harvests * perHarvest - cost
  return {
    crop,
    growDays: grow,
    harvests,
    plantings,
    seedPrice: seed?.price ?? null,
    seedShop: seed?.shop ?? null,
    product,
    perHarvest,
    profit,
    perDay: profit / days,
    days,
  }
}

// 게임이 쓰는 직업 id(Farmer.tiller 등).
export const TILLER = 1
export const ARTISAN = 4
export const AGRICULTURIST = 5

/** 계산기의 초기값: 오늘 날짜와 농부의 레벨과 직업. */
export function defaultSettings(progress: SaveProgress, farmer: FarmerProgress): Settings {
  const professions = new Set(farmer.professions ?? [])
  return {
    season: isSeason(progress.date.season) ? progress.date.season : 'spring',
    startDay: progress.date.day,
    anywhere: false,
    farmingLevel: farmer.skills?.farming.level ?? 0,
    fertilizer: 'none',
    tiller: professions.has(TILLER),
    agriculturist: professions.has(AGRICULTURIST),
    artisan: professions.has(ARTISAN),
    sale: 'raw',
  }
}

export function isSeason(value: string): value is SeasonId {
  return (SEASON_ORDER as string[]).includes(value)
}

/** 비료 아이템 id → 계산기의 비료. */
const FERTILIZER_ITEMS: Record<string, FertilizerId> = {
  '368': 'basic', '369': 'quality', '919': 'deluxe', '465': 'speed', '466': 'deluxeSpeed', '918': 'hyperSpeed',
}

export const LOCATION_NAMES: Record<string, string> = { Farm: '농장', Greenhouse: '온실', IslandWest: '진저섬 농장' }

export interface PlantedForecast {
  planted: PlantedCrop
  crop: Crop
  name: string
  fertilizer: string | null
  /** 오늘부터 작물이 죽거나 계절이 끝날 때까지의 수확 횟수. */
  harvests: number
  revenue: number
  /** 밖에서는 마지막 계절이 끝나 죽기 전에 다 자라지 못한다. */
  tooLate: boolean
  /** 오늘 물이 필요한데 아직 주지 않았다. */
  thirsty: boolean
}

/**
 * 오늘부터 계절이 끝날 때까지 예상되는 수확과 골드(밖에서는 작물이 죽을 때까지. 온실과 섬 농장은 계절이
 * 없으니 이번 계절이 끝날 때까지). 씨앗은 이미 심었으니 비용은 없다.
 */
export function forecast(planted: PlantedCrop, catalog: Catalog, progress: SaveProgress, s: Settings): PlantedForecast {
  const known = catalog.crops.find((c) => c.id === planted.seedId) ?? progress.modCrops?.find((c) => c.id === planted.seedId)
  const harvestName = planted.harvestId ? catalog.details.items?.[planted.harvestId] : undefined
  const name = catalog.details.crops?.[planted.seedId]?.nameKo ?? planted.name ?? harvestName ?? planted.seedId
  const crop: Crop = known ?? {
    id: planted.seedId, name, harvestId: planted.harvestId ?? '', seasons: [], phaseDays: [],
    regrowDays: planted.regrowDays ?? 0, harvestMin: 1, harvestMax: 1, extraHarvestChance: 0,
    price: planted.price ?? 0, category: 'other', trellis: false, paddy: false, seedPrices: {},
  }
  const fertilizerIds = planted.fertilizer?.split('|') ?? []
  const fertilizer = fertilizerIds.map((id) => FERTILIZER_ITEMS[id]).find((id) => id != null) ?? 'none'
  const fertilizerName = fertilizerIds.length === 0 ? null
    : fertilizerIds.map((id) => catalog.details.items?.[id] ?? id).join(', ')

  const season = isSeason(progress.date.season) ? progress.date.season : 'spring'
  const outdoors = planted.location === 'Farm'
  const seasons = outdoors && crop.seasons.length > 0 ? seasonsInARow(crop, season) : 1
  const daysLeft = Math.max(1, seasons) * DAYS_PER_SEASON - progress.date.day
  const first = planted.daysToHarvest
  const regrow = planted.regrowDays ?? crop.regrowDays
  let harvests = 0
  if (!planted.dead && first != null && first <= daysLeft) {
    harvests = 1 + (regrow > 0 ? Math.floor((daysLeft - first) / regrow) : 0)
  }
  const { perHarvest } = harvestValue(crop, { ...s, fertilizer })
  return {
    planted,
    crop,
    name,
    fertilizer: fertilizerName,
    harvests,
    revenue: harvests * perHarvest * planted.tiles,
    tooLate: outdoors && !planted.dead && first != null && first > daysLeft,
    thirsty: !planted.watered && !planted.dead && first != null && first > 0,
  }
}
