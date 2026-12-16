import type { Catalog, FarmerProgress, SaveProgress } from './api'
import { isMaxed } from './friendship'
import { craftingImage, itemImage, villagerImage } from './itemImages'

// 플레이어가 정한 목표. 이 브라우저에만 저장한다. 달성했는지는 저장하지 않고 진행도에서 계산한다.
const KEY = 'valleylog.goals'

/** 목표를 세울 수 있는 상세 페이지. */
export type GoalSection = 'fish' | 'cooking' | 'museum' | 'friends' | 'shipping' | 'crafting' | 'bundles'

export interface Goal {
  section: GoalSection
  /** 그 섹션의 항목 id. */
  id: string
}

export interface GoalStatus {
  name: string
  /** 할 일. 예: "잡기". */
  action: string
  /** 얼마나 왔는지. 예: "3 / 8 하트". */
  detail?: string
  image?: string
  done: boolean
}

/** 목표는 농장의 농부마다 따로 둔다. */
export const goalsKey = (farmId: string, farmer: FarmerProgress) => `${farmId}/${farmer.uniqueId}`

function loadAll(): Record<string, Goal[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Goal[]>
  } catch {
    return {}
  }
}

export const loadGoals = (key: string): Goal[] => loadAll()[key] ?? []

export const sameGoal = (a: Goal, b: Goal) => a.section === b.section && a.id === b.id

/** 저장된 목표를 고치고 결과를 돌려준다. 다른 탭에서 바꾼 것을 덮어쓰지 않도록 매번 새로 읽는다. */
export function changeGoals(key: string, change: (goals: Goal[]) => Goal[]): Goal[] {
  const all = loadAll()
  const goals = change(all[key] ?? [])
  if (goals.length > 0) all[key] = goals
  else delete all[key]
  localStorage.setItem(KEY, JSON.stringify(all))
  return goals
}

/** 목표의 지금 상태. 없는 항목이거나 달성 여부를 알 수 없으면(오래된 모드 등) null. */
export function goalStatus({ section, id }: Goal, catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress): GoalStatus | null {
  const details = catalog.details
  switch (section) {
    case 'fish': {
      const d = details.fish[id]
      return d ? { name: d.nameKo, action: '잡기', image: itemImage(id), done: farmer.fish.completedIds.includes(id) } : null
    }
    case 'cooking': {
      const d = details.cooking[id]
      return d ? { name: d.nameKo, action: '요리하기', image: itemImage(id), done: farmer.cooking.cooked.completedIds.includes(id) } : null
    }
    case 'museum': {
      const d = details.museum[id]
      return d ? { name: d.nameKo, action: '기증하기', image: itemImage(id), done: progress.museum.completedIds.includes(id) } : null
    }
    case 'shipping': {
      const d = details.shipping[id]
      return d && farmer.shipping
        ? { name: d.nameKo, action: '출하하기', image: itemImage(id), done: farmer.shipping.completedIds.includes(id) } : null
    }
    case 'crafting': {
      const d = details.crafting[id]
      return d && farmer.crafting
        ? { name: d.nameKo, action: '제작하기', image: craftingImage(id), done: farmer.crafting.crafted.completedIds.includes(id) } : null
    }
    case 'friends': {
      const d = details.villagers[id]
      const villager = catalog.villagers.find((v) => v.id === id)
      if (!d || !villager) return null
      const friendship = farmer.friendships.find((f) => f.villagerId === id)
      return {
        name: d.nameKo,
        action: '하트 다 채우기',
        detail: friendship ? `${friendship.hearts} / ${friendship.maxHearts} 하트` : '아직 만나지 않음',
        image: villagerImage(id),
        done: friendship != null && isMaxed(friendship),
      }
    }
    case 'bundles': {
      const d = details.bundleItems[id]
      const center = progress.communityCenter
      if (!d || !center || center.joja) return null
      const slots = center.rooms.flatMap((room) => room.bundles.flatMap((bundle) =>
        bundle.items.filter((item) => item.id === id).map((item) => item.donated || bundle.complete)))
      if (slots.length === 0) return null
      const filled = slots.filter(Boolean).length
      return {
        name: d.nameKo,
        action: '꾸러미에 넣기',
        detail: slots.length > 1 ? `${filled} / ${slots.length}곳` : undefined,
        image: id.startsWith('-') ? undefined : itemImage(id),
        done: filled === slots.length,
      }
    }
  }
}
