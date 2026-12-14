import type { BundleItem, Catalog, FarmerProgress, SaveProgress } from './api'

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
