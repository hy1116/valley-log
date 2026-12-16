import type { BuildingsData, Catalog, FarmBuilding } from './api'
import { ownedCount, type ItemsOwned } from './owned'

export interface BuildingStatus {
  building: FarmBuilding
  /** 정확히 이 종류로 서 있는 건물. */
  owned: number
  /** 지은 적이 있다: 이 종류나 이 종류에서 업그레이드된 건물이 서 있다. */
  reached: boolean
  /** 이 종류로 짓거나 업그레이드하는 중인 건물이 완성될 때까지의 일수. */
  inProgress: number | null
}

/** 로빈이 짓는 모든 건물 종류와, 그중 농장에 있는 것. */
export function buildingStatuses(catalog: Catalog, data: BuildingsData): BuildingStatus[] {
  const byId = new Map(catalog.buildings.map((b) => [b.id, b]))
  /** 이 종류와 여기까지 업그레이드해 온 모든 종류. */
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

/** 소지품과 상자에 있는 것으로 비용을 낼 때 아직 모자란 것. */
export interface Shortfall {
  gold: number
  materials: { id: string; count: number }[]
}

/** 모두 있으면 null. */
export function shortfall(cost: Cost, money: number, owned: ItemsOwned): Shortfall | null {
  const gold = Math.max(0, cost.price - money)
  const materials = cost.materials
    .map((m) => ({ id: m.id, count: m.count - ownedCount(owned, m.id) }))
    .filter((m) => m.count > 0)
  return gold > 0 || materials.length > 0 ? { gold, materials } : null
}

/** 로빈은 한 번에 한 가지 일만 맡는다. 진행 중인 마을 공사는 알 수 없다. */
export function robinIsBusy(data: BuildingsData) {
  return data.houseUpgradeDaysLeft != null
    || data.farm.some((b) => b.constructionDaysLeft != null || b.upgradeDaysLeft != null)
}
