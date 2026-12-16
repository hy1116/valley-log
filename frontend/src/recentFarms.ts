// Farms opened in this browser, so users don't have to keep their farm id around.
const KEY = 'valleylog.recentFarms'

export interface RecentFarm {
  id: string
  name: string | null
  /** Made in this browser, rather than only looked at. */
  mine?: boolean
  /** Had progress from the game when last opened. */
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
  // Looking at many other farms must not push out the player's own.
  const others = farms.filter((f) => !f.mine).slice(0, 8)
  localStorage.setItem(KEY, JSON.stringify(farms.filter((f) => f.mine || others.includes(f))))
}

/** Takes a farm off this browser's list, and returns the rest. The farm itself stays; opening it lists it again. */
export function forgetFarm(id: string): RecentFarm[] {
  const rest = loadRecentFarms().filter((f) => f.id !== id)
  localStorage.setItem(KEY, JSON.stringify(rest))
  return rest
}
