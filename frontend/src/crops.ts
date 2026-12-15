// Crop profit, following the game's own formulas (Crop.harvest, HoeDirt.applySpeedIncreases, Object.sellToStorePrice).
// Extra harvests and quality are random, so the results are expected (average) values.

import type { Crop, SeasonId } from './api'

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'fall', 'winter']
export const DAYS_PER_SEASON = 28

export type FertilizerId = 'none' | 'basic' | 'quality' | 'deluxe' | 'speed' | 'deluxeSpeed' | 'hyperSpeed'

export interface Fertilizer {
  label: string
  /** 1 basic, 2 quality, 3 deluxe (deluxe also makes every crop at least silver). */
  quality: number
  /** Share of the growth days removed. */
  speed: number
  /** Pierre's price; 0 for those not sold for gold (Qi's shop). */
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
  /** Day of the season the seeds go in (1–28). */
  startDay: number
  /** Greenhouse or Ginger Island: any crop, any season. */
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
  /** Days from planting to the first harvest, after fertilizer and Agriculturist. */
  growDays: number
  harvests: number
  /** Times seeds are bought: once for crops that regrow. */
  plantings: number
  seedPrice: number | null
  seedShop: string | null
  /** What is sold, e.g. "와인"; null when sold as harvested. */
  product: string | null
  /** Expected gold per harvest of one tile. */
  perHarvest: number
  profit: number
  /** Profit per day of the days left until the crop dies. */
  perDay: number
  /** Days from the start until the last day the crop can grow. */
  days: number
}

/**
 * Days to the first harvest after fertilizer and Agriculturist: the days removed are spread over the phases the
 * way the game does, in the game's float math (e.g. 10 days × 10% removes exactly 1 day).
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

/** Chances of normal, silver, gold and iridium for the first item of a harvest. */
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

/** Expected items per harvest: a random count between min and max, then each extra chance repeated. */
export function itemsPerHarvest(crop: Crop): number {
  const chance = Math.min(0.9, crop.extraHarvestChance)
  return (crop.harvestMin + Math.max(crop.harvestMin, crop.harvestMax)) / 2 + chance / (1 - chance)
}

/** Keg or jar product of a crop, by the game's machine rules; null when the machine does not take it. */
export function artisanProduct(crop: Crop, sale: SaleMode): { name: string; price: number; artisan: boolean } | null {
  if (sale === 'keg') {
    if (crop.harvestId === '304') return { name: '페일 에일', price: 300, artisan: true }
    if (crop.harvestId === '262') return { name: '맥주', price: 200, artisan: true }
    // Five beans make one coffee.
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

/** Seasons in a row, from the given one, that the crop survives outdoors. */
function seasonsInARow(crop: Crop, season: SeasonId): number {
  let count = 0
  for (let i = SEASON_ORDER.indexOf(season); i < SEASON_ORDER.length && crop.seasons.includes(SEASON_ORDER[i]); i++) count++
  // Winter ends the year, but a crop that also grows in spring would carry on; no vanilla crop does.
  return count
}

export function cheapestSeed(crop: Crop): { price: number; shop: string } | null {
  const offers = Object.entries(crop.seedPrices)
  if (offers.length === 0) return null
  const [shop, price] = offers.reduce((best, offer) => (offer[1] < best[1] ? offer : best))
  return { price, shop }
}

/** Null when the crop cannot be planted in this season outdoors. */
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

  const items = itemsPerHarvest(crop)
  const product = artisanProduct(crop, s.sale)
  let perHarvest: number
  if (product) {
    perHarvest = items * Math.floor(product.price * (product.artisan && s.artisan ? 1.4 : 1))
  } else {
    const bonus = s.tiller && ['vegetable', 'fruit', 'flower'].includes(crop.category) ? 1.1 : 1
    const sell = (quality: number) => Math.floor(crop.price * QUALITY_MULTIPLIERS[quality] * bonus)
    const chances = qualityChances(s.farmingLevel, fertilizer.quality)
    const first = chances.reduce((sum, chance, quality) => sum + chance * sell(quality), 0)
    // Only the first item gets a quality roll; the extra ones are normal quality.
    perHarvest = first + (items - 1) * sell(0)
  }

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
    product: product?.name ?? null,
    perHarvest,
    profit,
    perDay: profit / days,
    days,
  }
}
