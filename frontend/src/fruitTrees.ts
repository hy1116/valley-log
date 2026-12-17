// 과일나무와 거대 작물. 게임의 Data/FruitTrees·Data/GiantCrops와 FruitTree.GetQuality를 따른다.
// 나무가 8종뿐이라 카탈로그로 만들지 않고 손으로 적었다. 가격은 가격 카탈로그(/api/catalog/prices)에서 읽는다.

import type { PlantedFruitTree, PriceEntry, SeasonId } from './api'
import { DAYS_PER_SEASON, SEASON_ORDER, artisanProduct, type Settings } from './crops'

export interface FruitTree {
  /** 묘목 id. Data/FruitTrees의 키다. */
  saplingId: string
  fruitId: string
  seasons: SeasonId[]
}

export const FRUIT_TREES: FruitTree[] = [
  { saplingId: '628', fruitId: '638', seasons: ['spring'] },
  { saplingId: '629', fruitId: '634', seasons: ['spring'] },
  { saplingId: '630', fruitId: '635', seasons: ['summer'] },
  { saplingId: '631', fruitId: '636', seasons: ['summer'] },
  { saplingId: '69', fruitId: '91', seasons: ['summer'] },
  { saplingId: '835', fruitId: '834', seasons: ['summer'] },
  { saplingId: '632', fruitId: '637', seasons: ['fall'] },
  { saplingId: '633', fruitId: '613', seasons: ['fall'] },
]

/** 묘목을 심고 다 자랄 때까지의 일수. */
export const FRUIT_TREE_GROW_DAYS = 28
const DAYS_PER_YEAR = DAYS_PER_SEASON * 4
/** 다 자란 뒤 112일마다 열매 품질이 한 단계(일반 → 은 → 금 → 이리듐) 오른다. */
const DAYS_PER_QUALITY = DAYS_PER_YEAR
const QUALITY_MULTIPLIERS = [1, 1.25, 1.5, 2]

/** 다 자란 지 며칠 된 나무의 열매 품질(0 일반 ~ 3 이리듐). */
export function fruitQuality(daysSinceMature: number): number {
  return Math.min(3, Math.max(0, Math.floor(daysSinceMature / DAYS_PER_QUALITY)))
}

/** 열매 하나를 파는 값. 술통과 병조림은 열매의 품질을 따지지 않는다. */
export function fruitValue(price: number, quality: number, s: Settings): { value: number; product: string | null } {
  const product = artisanProduct(
    { id: '', name: '', harvestId: '', seasons: [], phaseDays: [], regrowDays: 0, harvestMin: 1, harvestMax: 1,
      extraHarvestChance: 0, price, category: 'fruit', trellis: false, paddy: false, seedPrices: {} },
    s.sale)
  if (product) return { value: Math.floor(product.price * (product.artisan && s.artisan ? 1.4 : 1)), product: product.name }
  return { value: Math.floor(price * QUALITY_MULTIPLIERS[quality] * (s.tiller ? 1.1 : 1)), product: null }
}

export interface FruitTreeResult {
  tree: FruitTree
  name: string
  saplingPrice: number | null
  /** 골드로 살 수 없을 때 교환하는 물건. 예: "용의 이빨 5개". */
  saplingTrade: string | null
  product: string | null
  /** 한 해에 열매가 열리는 날. */
  fruitsPerYear: number
  /** 다 자란 첫 해(일반 품질)와 이리듐 품질이 된 뒤의 한 해 수익. */
  firstYear: number
  iridiumYear: number
  /** 심은 날부터 판 열매 값이 묘목값을 넘는 날까지. 묘목을 골드로 살 수 없거나 10년 안에 넘지 못하면 null. */
  paybackDays: number | null
}

/** 계산기의 계절과 심는 날에 묘목을 심었을 때의 나무 한 그루. */
export function fruitTreeProfit(tree: FruitTree, prices: Record<string, PriceEntry>, s: Settings): FruitTreeResult {
  const fruit = prices[tree.fruitId]
  const sapling = prices[tree.saplingId]
  const price = fruit?.price ?? 0
  const shop = sapling?.shops?.find((o) => o.price != null) ?? null
  const trade = sapling?.shops?.find((o) => o.trade != null) ?? null
  const fruitsPerYear = s.anywhere ? DAYS_PER_YEAR : tree.seasons.length * DAYS_PER_SEASON
  const { product } = fruitValue(price, 0, s)

  let paybackDays: number | null = null
  const cost = shop?.price ?? null
  if (cost != null) {
    const startSeason = SEASON_ORDER.indexOf(s.season)
    let earned = 0
    for (let day = FRUIT_TREE_GROW_DAYS; day < DAYS_PER_YEAR * 10; day++) {
      const season = SEASON_ORDER[(startSeason + Math.floor((s.startDay - 1 + day) / DAYS_PER_SEASON)) % 4]
      if (!s.anywhere && !tree.seasons.includes(season)) continue
      earned += fruitValue(price, fruitQuality(day - FRUIT_TREE_GROW_DAYS), s).value
      if (earned >= cost) {
        paybackDays = day
        break
      }
    }
  }
  return {
    tree,
    name: fruit?.nameKo ?? tree.fruitId,
    saplingPrice: cost,
    saplingTrade: trade?.trade ? `${trade.trade} ${trade.tradeCount ?? 1}개` : null,
    product,
    fruitsPerYear,
    firstYear: fruitsPerYear * fruitValue(price, 0, s).value,
    iridiumYear: fruitsPerYear * fruitValue(price, 3, s).value,
    paybackDays,
  }
}

/** 거대 작물이 되는 작물의 수확물 id. 거대 작물 하나에서 15~21개가 나온다. */
export const GIANT_CROP_HARVESTS = new Set(['190', '254', '276', 'Powdermelon'])

/**
 * 심어 둔 과일나무가 오늘부터 이번 계절이 끝날 때까지 줄 열매와 골드(매일 딴다고 본다). 지금 달린 열매도 넣는다.
 * 밖에 있는 나무는 제철에만 열린다. 모드 나무처럼 계절을 모르면 지금 달린 열매만 센다.
 */
export function treeForecast(planted: PlantedFruitTree, price: number, season: SeasonId, day: number, s: Settings): {
  tree: FruitTree | undefined
  /** 이번 계절에 열매가 열리는지. 모르면 null. */
  inSeason: boolean | null
  fruits: number
  revenue: number
} {
  const tree = FRUIT_TREES.find((t) => t.saplingId === planted.treeId || t.fruitId === planted.fruitId)
  const inSeason = planted.location !== 'Farm' ? true : tree ? tree.seasons.includes(season) : null
  let fruits = planted.fruits
  if (inSeason) {
    // 다 자란 나무는 내일부터 매일, 자라는 나무는 다 자라는 날부터 열린다.
    fruits += planted.daysToMature === 0 ? DAYS_PER_SEASON - day : Math.max(0, DAYS_PER_SEASON + 1 - day - planted.daysToMature)
  }
  return { tree, inSeason, fruits, revenue: fruits * fruitValue(price, planted.quality, s).value * planted.trees }
}

/** 거대 작물 하나에서 나오는 수확물의 평균 개수(15~21개). */
export const GIANT_CROP_YIELD = 18
