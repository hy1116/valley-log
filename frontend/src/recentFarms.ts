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
