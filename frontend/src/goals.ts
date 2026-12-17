import type { Catalog, CollectionProgress, FarmerProgress, SaveProgress, Skills } from './api'
import { formatGold } from './format'
import { isMaxed } from './friendship'
import { craftingImage, itemImage, villagerImage } from './itemImages'

export interface GoalStatus {
  name: string
  /** 할 일. 예: "잡기". */
  action: string
  /** 얼마나 왔는지. 예: "3 / 8 하트". */
  detail?: string
  image?: string
  done: boolean
  /** 숫자 목표: 지금 값과 목표. */
  count?: { value: number; target: number }
  /** 누르면 갈 곳(농장 주소 뒤). 없으면 항목의 상세 페이지. */
  link?: string
}

export interface CountGoal {
  id: string
  label: string
  /** 목표 이름. 예: "물고기 40종 잡기". */
  title: (target: number) => string
  format: (n: number) => string
  /** 지금 값. 모르면(오래된 모드) null. */
  value: (progress: SaveProgress, farmer: FarmerProgress) => number | null
  /** 정할 수 있는 가장 큰 숫자. */
  max: (progress: SaveProgress, farmer: FarmerProgress) => number
  /** 탭의 주소. 개요면 빈 문자열. */
  link: string
}

const MAX_MONEY = 10_000_000_000_000
const gold = (n: number) => formatGold(n)
const plain = (unit: string) => (n: number) => `${n.toLocaleString('ko-KR')}${unit}`

function skill(id: keyof Omit<Skills, 'luck'>, label: string): CountGoal {
  return {
    id, label: `${label} 레벨`, title: (t) => `${label} 레벨 ${t} 달성`, format: plain(''),
    value: (_, f) => f.skills?.[id].level ?? null, max: () => 10, link: '',
  }
}

function collection(id: string, label: string, verb: string, unit: string, link: string,
  pick: (p: SaveProgress, f: FarmerProgress) => CollectionProgress | null | undefined): CountGoal {
  return {
    id, label: `${label} 수`, title: (t) => `${label} ${t.toLocaleString('ko-KR')}${unit} ${verb}`, format: plain(unit),
    value: (p, f) => pick(p, f)?.completed ?? null, max: (p, f) => pick(p, f)?.total ?? 0, link,
  }
}

/** 숫자 목표로 셀 수 있는 것. 서버의 CountGoals와 같은 규칙을 쓴다. */
export const COUNT_GOALS: CountGoal[] = [
  { id: 'money', label: '가진 골드', title: (t) => `${gold(t)} 모으기`, format: gold, value: (_, f) => f.money, max: () => MAX_MONEY, link: '' },
  { id: 'earned', label: '총 수익', title: (t) => `총 수익 ${gold(t)} 달성`, format: gold, value: (_, f) => f.totalMoneyEarned, max: () => MAX_MONEY, link: '' },
  skill('farming', '농사'),
  skill('foraging', '채집'),
  skill('fishing', '낚시'),
  skill('mining', '채광'),
  skill('combat', '전투'),
  collection('fish', '물고기', '잡기', '종', '/fish', (_, f) => f.fish),
  collection('cooking', '요리', '만들기', '종', '/cooking', (_, f) => f.cooking.cooked),
  collection('crafting', '제작', '만들기', '종', '/crafting', (_, f) => f.crafting?.crafted),
  collection('shipping', '출하', '하기', '종', '/shipping', (_, f) => f.shipping),
  collection('museum', '박물관 기증', '채우기', '개', '/museum', (p) => p.museum),
  {
    id: 'friends', label: '하트를 다 채운 주민', title: (t) => `주민 ${t}명과 하트 다 채우기`, format: plain('명'),
    value: (_, f) => f.friendships.filter(isMaxed).length, max: (_, f) => f.friendships.length, link: '/friends',
  },
  {
    id: 'walnuts', label: '황금 호두', title: (t) => `황금 호두 ${t}개 찾기`, format: plain('개'),
    value: (p) => p.goldenWalnuts?.found ?? null, max: (p) => Math.max(130, p.goldenWalnuts?.found ?? 0), link: '/walnuts',
  },
  {
    id: 'achievements', label: '업적', title: (t) => `업적 ${t}개 달성`, format: plain('개'),
    // 1.6.0까지의 모드는 받은 업적을 보내지 않는다.
    value: (_, f) => (f.achievements.every((a) => a.achieved == null) ? null : f.achievements.filter((a) => a.achieved).length),
    max: (_, f) => f.achievements.length, link: '/achievements',
  },
]

/** 숫자 칸에 미리 넣어 둘 다음 목표. 돈은 1·2·5로 시작하는 딱 떨어지는 금액, 도감은 다음 10 단위다. */
export function suggestTarget(goal: CountGoal, value: number, max: number): number {
  let next: number
  if (goal.id === 'money' || goal.id === 'earned') {
    next = 1000
    for (let unit = 1000; next <= value; unit *= 10) {
      next = [1, 2, 5].map((m) => m * unit).find((n) => n > value) ?? unit * 10
    }
  } else if (['fish', 'cooking', 'crafting', 'shipping', 'museum', 'walnuts'].includes(goal.id)) {
    next = Math.floor(value / 10) * 10 + 10
  } else {
    next = value + 1
  }
  return Math.min(max, next)
}

/** 목표의 지금 상태. 없는 항목이거나 달성 여부를 알 수 없으면(오래된 모드 등) null. 서버의 FarmGoals와 같은 규칙을 쓴다. */
export function goalStatus(section: string, id: string, catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress,
  target?: number | null): GoalStatus | null {
  const details = catalog.details
  switch (section) {
    case 'count': {
      const goal = COUNT_GOALS.find((g) => g.id === id)
      const value = goal?.value(progress, farmer)
      if (!goal || value == null || target == null) return null
      return {
        name: goal.title(target),
        action: '',
        detail: `${goal.format(value)} / ${goal.format(target)}`,
        done: value >= target,
        count: { value, target },
        link: goal.link,
      }
    }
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
    default:
      return null
  }
}
