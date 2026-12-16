import type { BundleItem, Catalog, FarmerProgress, RecipeIngredient, SaveProgress } from './api'

/** 가진 아이템: 접두사 없는 id → 품질별 개수(일반, 은, 금, 이리듐). */
export type ItemsOwned = Record<string, number[]>

/** 품질 0, 1, 2, 4 → 품질별 개수의 위치. */
function qualityIndex(quality: number) {
  return quality >= 4 ? 3 : quality >= 2 ? 2 : quality >= 1 ? 1 : 0
}

/** 주어진 품질 이상으로 가진 아이템 개수. */
export function ownedCount(owned: ItemsOwned | null | undefined, id: string, minQuality = 0) {
  const counts = owned?.[id]
  if (!counts) return 0
  return counts.slice(qualityIndex(minQuality)).reduce((sum, n) => sum + n, 0)
}

/** 가진 것으로 지금 바로 채울 수 있는 꾸러미 칸. 골드 칸은 아이템이 아니다. */
export function canFillBundleSlot(owned: ItemsOwned | null | undefined, item: BundleItem) {
  return !item.donated && item.id !== '-1' && ownedCount(owned, item.id, item.quality) >= item.count
}

export interface Fillable {
  museum: string[]
  shipping: string[]
  /** 아직 필요한 꾸러미마다 센 칸 수. */
  bundleSlots: number
}

/** 소지품과 상자에 이미 있는 아이템으로 채울 수 있는 것. */
export function fillable(catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress, owned: ItemsOwned): Fillable {
  const donated = new Set(progress.museum.completedIds)
  const shipped = new Set(farmer.shipping?.completedIds ?? [])
  const has = (id: string) => ownedCount(owned, id) > 0
  return {
    museum: catalog.museum.map((m) => m.id).filter((id) => !donated.has(id) && has(id)),
    shipping: farmer.shipping ? catalog.shipping.map((s) => s.id).filter((id) => !shipped.has(id) && has(id)) : [],
    bundleSlots: (progress.communityCenter?.rooms ?? [])
      .flatMap((r) => r.bundles)
      .filter((b) => !b.complete)
      .reduce((sum, b) => sum + b.items.filter((i) => canFillBundleSlot(owned, i)).length, 0),
  }
}

/** 종류만 맞으면 되는 재료가 받는 아이템. 아무 물고기("-4")는 카탈로그에서 가져온다. */
const ANY_OF: Record<string, string[]> = {
  // 닭(흰색, 갈색, 큰 것), 공허, 오리, 타조, 황금 달걀. 공룡 알은 유물이다.
  '-5': ['176', '174', '180', '182', '305', '442', '289', '928'],
  // 소젖과 염소젖, 그리고 큰 것.
  '-6': ['184', '186', '436', '438'],
  // 네 계절의 야생 씨앗.
  '-777': ['495', '496', '497', '498'],
}

/** 레시피 재료를 몇 개 가졌는지. 모드가 알려 주지 않는 기계는 null. */
export function ingredientCount(catalog: Catalog, owned: ItemsOwned, id: string): number | null {
  if (id.startsWith('(')) return null
  const ids = id === '-4' ? catalog.fish.map((f) => f.id) : ANY_OF[id] ?? [id]
  return ids.reduce((sum, i) => sum + ownedCount(owned, i), 0)
}

/** 가진 재료로 레시피를 몇 번 만들 수 있는지. 알 수 없으면 null. 배웠는지는 따지지 않는다. */
export function craftableTimes(catalog: Catalog, owned: ItemsOwned | null | undefined, ingredients: RecipeIngredient[] | undefined): number | null {
  if (!owned || !ingredients?.length) return null
  const times = ingredients.map((i) => {
    const held = ingredientCount(catalog, owned, i.id)
    return held == null ? null : Math.floor(held / i.count)
  })
  // 재료 하나만 없어도 만들 수 없으니, 다른 재료를 몰라도 답이 정해진다.
  if (times.includes(0)) return 0
  return times.includes(null) ? null : Math.min(...(times as number[]))
}

/** 호스트의 농가에 아직 부엌이 없다. 모르면 false다. 오두막 정보가 없는 일꾼도 마찬가지다. */
export function lacksKitchen(progress: SaveProgress, farmer: FarmerProgress) {
  return farmer.host && progress.buildings?.houseUpgradeLevel === 0
}
