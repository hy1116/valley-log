// 이 브라우저에서 연 농장. 이용자가 농장 id를 따로 기억하지 않아도 되게 한다.
const KEY = 'valleylog.recentFarms'

export interface RecentFarm {
  id: string
  name: string | null
  /** 구경만 한 것이 아니라 이 브라우저에서 만든 농장. */
  mine?: boolean
  /** 마지막으로 열었을 때 게임에서 온 진행도가 있었다. */
  linked?: boolean
}

export function loadRecentFarms(): RecentFarm[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as RecentFarm[]
  } catch {
    return []
  }
}

export function rememberFarm(farm: RecentFarm) {
  const known = loadRecentFarms()
  const mine = farm.mine || known.some((f) => f.id === farm.id && f.mine)
  const farms = [{ ...farm, mine }, ...known.filter((f) => f.id !== farm.id)]
  // 다른 농장을 많이 구경해도 자기 농장이 밀려나면 안 된다.
  const others = farms.filter((f) => !f.mine).slice(0, 8)
  localStorage.setItem(KEY, JSON.stringify(farms.filter((f) => f.mine || others.includes(f))))
}

/** 농장을 이 브라우저의 목록에서 빼고 나머지를 돌려준다. 농장은 그대로 있고, 다시 열면 목록에 들어온다. */
export function forgetFarm(id: string): RecentFarm[] {
  const rest = loadRecentFarms().filter((f) => f.id !== id)
  localStorage.setItem(KEY, JSON.stringify(rest))
  return rest
}
