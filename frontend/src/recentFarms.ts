// Farms opened in this browser, so users don't have to keep their farm id around.
const KEY = 'valleylog.recentFarms'

export interface RecentFarm {
  id: string
  name: string | null
}

export function loadRecentFarms(): RecentFarm[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as RecentFarm[]
  } catch {
    return []
  }
}

export function rememberFarm(farm: RecentFarm) {
  const others = loadRecentFarms().filter((f) => f.id !== farm.id)
  localStorage.setItem(KEY, JSON.stringify([farm, ...others].slice(0, 8)))
}

/** Takes a farm off this browser's list, and returns the rest. The farm itself stays; opening it lists it again. */
export function forgetFarm(id: string): RecentFarm[] {
  const rest = loadRecentFarms().filter((f) => f.id !== id)
  localStorage.setItem(KEY, JSON.stringify(rest))
  return rest
}
