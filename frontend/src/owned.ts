import type { BundleItem, Catalog, FarmerProgress, RecipeIngredient, SaveProgress } from './api'

/** Held objects: unqualified id → count per quality (normal, silver, gold, iridium). */
export type ItemsOwned = Record<string, number[]>

/** Quality 0, 1, 2, 4 → index into the per-quality counts. */
function qualityIndex(quality: number) {
  return quality >= 4 ? 3 : quality >= 2 ? 2 : quality >= 1 ? 1 : 0
}

/** How many of an item are held at the given quality or better. */
export function ownedCount(owned: ItemsOwned | null | undefined, id: string, minQuality = 0) {
  const counts = owned?.[id]
  if (!counts) return 0
  return counts.slice(qualityIndex(minQuality)).reduce((sum, n) => sum + n, 0)
}

/** A bundle slot that can be filled right now from what is held. Gold slots are not items. */
export function canFillBundleSlot(owned: ItemsOwned | null | undefined, item: BundleItem) {
  return !item.donated && item.id !== '-1' && ownedCount(owned, item.id, item.quality) >= item.count
}

export interface Fillable {
  museum: string[]
  shipping: string[]
  /** Bundle slots, counted per bundle that still needs them. */
  bundleSlots: number
}

/** What could be ticked off with items already in inventories and chests. */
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

/** What the ingredients that take any of a kind accept; any fish ("-4") comes from the catalog. */
const ANY_OF: Record<string, string[]> = {
  // Chicken (white, brown, large), void, duck, ostrich and golden eggs. Dinosaur eggs are artifacts.
  '-5': ['176', '174', '180', '182', '305', '442', '289', '928'],
  // Cow and goat milk, and the large ones.
  '-6': ['184', '186', '436', '438'],
  // The four seasons' wild seeds.
  '-777': ['495', '496', '497', '498'],
}

/** How many of a recipe's ingredient are held; null for machines, which the mod does not report. */
export function ingredientCount(catalog: Catalog, owned: ItemsOwned, id: string): number | null {
  if (id.startsWith('(')) return null
  const ids = id === '-4' ? catalog.fish.map((f) => f.id) : ANY_OF[id] ?? [id]
  return ids.reduce((sum, i) => sum + ownedCount(owned, i), 0)
}

/** How many times a recipe's ingredients are held; null when that can't be told. Ignores whether it is learned. */
export function craftableTimes(catalog: Catalog, owned: ItemsOwned | null | undefined, ingredients: RecipeIngredient[] | undefined): number | null {
  if (!owned || !ingredients?.length) return null
  const times = ingredients.map((i) => {
    const held = ingredientCount(catalog, owned, i.id)
    return held == null ? null : Math.floor(held / i.count)
  })
  // One missing ingredient settles it, even if another is unknown.
  if (times.includes(0)) return 0
  return times.includes(null) ? null : Math.min(...(times as number[]))
}

/** The host's farmhouse has no kitchen yet. False when unknown, as for farmhands, whose cabins are not reported. */
export function lacksKitchen(progress: SaveProgress, farmer: FarmerProgress) {
  return farmer.host && progress.buildings?.houseUpgradeLevel === 0
}
