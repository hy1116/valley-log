import type { BuildingsData, Catalog, FarmBuilding } from './api'
import { ownedCount, type ItemsOwned } from './owned'

export interface BuildingStatus {
  building: FarmBuilding
  /** Standing buildings of exactly this type. */
  owned: number
  /** Built at some point: this type, or one that upgrades it, stands. */
  reached: boolean
  /** Days until one being built or upgraded into this type is done. */
  inProgress: number | null
}

/** Every building type Robin builds, with what the farm has of it. */
export function buildingStatuses(catalog: Catalog, data: BuildingsData): BuildingStatus[] {
  const byId = new Map(catalog.buildings.map((b) => [b.id, b]))
  /** This type and every type it was upgraded from. */
  const lineage = (type: string): string[] => {
    const types: string[] = []
    for (let t: string | null | undefined = type; t && !types.includes(t); t = byId.get(t)?.upgradeFrom) types.push(t)
    return types
  }
  const standing = data.farm.filter((b) => b.constructionDaysLeft == null)
  const reached = new Set(standing.flatMap((b) => lineage(b.type)))
  return catalog.buildings.map((building) => {
    const days = [
      ...data.farm.filter((b) => b.type === building.id && b.constructionDaysLeft != null).map((b) => b.constructionDaysLeft as number),
      ...(building.upgradeFrom
        ? data.farm.filter((b) => b.type === building.upgradeFrom && b.upgradeDaysLeft != null).map((b) => b.upgradeDaysLeft as number)
        : []),
    ]
    return {
      building,
      owned: standing.filter((b) => b.type === building.id).length,
      reached: reached.has(building.id),
      inProgress: days.length > 0 ? Math.min(...days) : null,
    }
  })
}

export interface Cost {
  price: number
  materials: { id: string; count: number }[]
}

/** What is still missing to pay for something, with what inventories and chests hold. */
export interface Shortfall {
  gold: number
  materials: { id: string; count: number }[]
}

/** Null when everything is there. */
export function shortfall(cost: Cost, money: number, owned: ItemsOwned): Shortfall | null {
  const gold = Math.max(0, cost.price - money)
  const materials = cost.materials
    .map((m) => ({ id: m.id, count: m.count - ownedCount(owned, m.id) }))
    .filter((m) => m.count > 0)
  return gold > 0 || materials.length > 0 ? { gold, materials } : null
}

/** Robin takes one job at a time. Her town projects under way are not reported. */
export function robinIsBusy(data: BuildingsData) {
  return data.houseUpgradeDaysLeft != null
    || data.farm.some((b) => b.constructionDaysLeft != null || b.upgradeDaysLeft != null)
}
