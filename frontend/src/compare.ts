import type { Catalog, CollectionProgress, FarmerProgress, SaveProgress } from './api'
import { heartTotals, isMaxed } from './friendship'
import { craftingImage, itemImage, villagerImage } from './itemImages'
import { SECTIONS, type Section } from './sections'

/** 비교하는 탭, 메뉴 순서. 종합 달성률은 이 항목들을 같은 비중으로 평균낸다. */
const COMPARED = ['fish', 'cooking', 'crafting', 'shipping', 'museum', 'bundles', 'monsters', 'friends'] as const
export type ComparedSection = (typeof COMPARED)[number]

/** 농장 하나의 한 항목. */
export interface Side {
  done: number
  total: number
  ids: Set<string>
  /** 이 농장에 있는 것. 꾸러미는 농장마다 다를 수 있다. 모두 있으면 null. */
  available: Set<string> | null
}

export interface Comparison {
  section: ComparedSection
  label: string
  mine: Side
  theirs: Side
  onlyMine: string[]
  onlyTheirs: string[]
}

const collection = (c: CollectionProgress): Side => ({ done: c.completed, total: c.total, ids: new Set(c.completedIds), available: null })

/** 오래된 모드라서 모르거나 비교할 수 없으면(조자 농장의 꾸러미) null. */
function side(section: ComparedSection, progress: SaveProgress, farmer: FarmerProgress): Side | null {
  switch (section) {
    case 'fish': return collection(farmer.fish)
    case 'cooking': return collection(farmer.cooking.cooked)
    case 'crafting': return farmer.crafting ? collection(farmer.crafting.crafted) : null
    case 'shipping': return farmer.shipping ? collection(farmer.shipping) : null
    case 'museum': return collection(progress.museum)
    case 'bundles': {
      const center = progress.communityCenter
      if (!center || center.joja) return null
      const bundles = center.rooms.flatMap((room) => room.bundles)
      return {
        done: center.completed,
        total: center.total,
        ids: new Set(bundles.filter((b) => b.complete).map((b) => b.name)),
        available: new Set(bundles.map((b) => b.name)),
      }
    }
    case 'monsters': {
      const goals = farmer.monsterGoals
      return goals ? { done: goals.filter((g) => g.complete).length, total: goals.length, ids: new Set(goals.filter((g) => g.complete).map((g) => g.id)), available: null } : null
    }
    case 'friends': {
      const [done, total] = heartTotals(farmer.friendships)
      return { done, total, ids: new Set(farmer.friendships.filter(isMaxed).map((f) => f.villagerId)), available: null }
    }
  }
}

const missing = (from: Side, to: Side) => [...from.ids].filter((id) => !to.ids.has(id) && (!to.available || to.available.has(id)))

/** 두 농장 모두 아는 항목만 비교한다. */
export function compare(mine: { progress: SaveProgress; farmer: FarmerProgress }, theirs: { progress: SaveProgress; farmer: FarmerProgress }): Comparison[] {
  return COMPARED.flatMap((section) => {
    const a = side(section, mine.progress, mine.farmer)
    const b = side(section, theirs.progress, theirs.farmer)
    if (!a || !b) return []
    const label = SECTIONS.find((s) => s.id === section)!.label
    return [{ section, label, mine: a, theirs: b, onlyMine: missing(a, b), onlyTheirs: missing(b, a) }]
  })
}

export const rate = (side: Side) => (side.total > 0 ? (side.done / side.total) * 100 : 0)

/** 항목마다 같은 비중으로 평균낸 달성률. */
export function overall(sides: Side[]) {
  return sides.length > 0 ? sides.reduce((sum, s) => sum + rate(s), 0) / sides.length : 0
}

/** 상세 페이지가 있는 탭. 꾸러미는 재료마다 페이지가 있어서 꾸러미 이름으로는 갈 수 없다. */
const WITH_DETAILS: Section[] = ['fish', 'cooking', 'crafting', 'shipping', 'museum', 'friends']

export function itemInfo(section: ComparedSection, id: string, catalog: Catalog): { name: string; image?: string; path?: string } {
  const d = catalog.details
  const path = WITH_DETAILS.includes(section) ? `/${section}/${encodeURIComponent(id)}` : undefined
  switch (section) {
    case 'fish': return { name: d.fish[id]?.nameKo ?? id, image: itemImage(id), path }
    case 'cooking': return { name: d.cooking[id]?.nameKo ?? id, image: itemImage(id), path }
    case 'crafting': return { name: d.crafting[id]?.nameKo ?? id, image: craftingImage(id), path }
    case 'shipping': return { name: d.shipping[id]?.nameKo ?? id, image: itemImage(id), path }
    case 'museum': return { name: d.museum[id]?.nameKo ?? id, image: itemImage(id), path }
    case 'friends': return { name: d.villagers[id]?.nameKo ?? id, image: villagerImage(id), path }
    case 'bundles': return { name: d.bundles[id] ?? id }
    case 'monsters': return { name: d.monsters[id]?.nameKo ?? id }
  }
}
