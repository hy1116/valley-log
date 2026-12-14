// Types mirror the Spring Boot API (com.valleylog.*).

export type Season = 'spring' | 'summer' | 'fall' | 'winter'

export interface GameDate {
  year: number
  season: Season | string
  day: number
}

export interface CollectionProgress {
  completed: number
  total: number
  completedIds: string[]
}

export interface Friendship {
  villagerId: string
  name: string
  points: number
  hearts: number
  maxHearts: number
}

export interface CookingProgress {
  /** Dishes cooked at least once. */
  cooked: CollectionProgress
  /** Catalog ids of learned recipes. */
  knownIds: string[]
}

export interface FarmerProgress {
  uniqueId: number
  name: string
  host: boolean
  money: number
  totalMoneyEarned: number
  fish: CollectionProgress
  friendships: Friendship[]
  cooking: CookingProgress
}

export interface SaveProgress {
  gameVersion: string | null
  farmName: string | null
  date: GameDate
  museum: CollectionProgress
  farmers: FarmerProgress[]
}

export interface InstalledMod {
  id: string
  name: string | null
  version: string | null
  author: string | null
}

export interface FarmView {
  id: string
  name: string | null
  lastCapturedAt: string | null
  lastReceivedAt: string | null
  progress: SaveProgress | null
  /** Only present when the data came from the mod. */
  smapiVersion: string | null
  /** The host's installed SMAPI mods; null when unknown. */
  mods: InstalledMod[] | null
  /** Mod download that sent the latest data. */
  installId: string | null
}

export interface CreatedFarm {
  farmId: string
  ingestToken: string
}

export type FishType = 'ROD' | 'CRAB_POT' | 'LEGENDARY' | 'LEGENDARY_FAMILY'

export interface Fish {
  id: string
  name: string
  type: FishType
}

export interface MuseumItem {
  id: string
  name: string
  kind: 'ARTIFACT' | 'MINERAL'
}

export interface CookingRecipe {
  id: string
  name: string
  recipeName: string
}

export interface Villager {
  id: string
  name: string
  marriageable: boolean
}

export interface Catalog {
  fish: Fish[]
  museum: MuseumItem[]
  villagers: Villager[]
  cooking: CookingRecipe[]
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) {
    let detail = response.statusText
    try {
      detail = (await response.json()).detail ?? detail
    } catch {
      // not a JSON problem response
    }
    throw new ApiError(response.status, detail)
  }
  return response.json() as Promise<T>
}

export const api = {
  getFarm: (farmId: string) => request<FarmView>(`/api/farms/${encodeURIComponent(farmId)}`),

  createFarm: (name: string) =>
    request<CreatedFarm>('/api/farms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name || null }),
    }),

  importSave: (token: string, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return request<{ farmId: string; applied: boolean }>('/api/ingest/save', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    })
  },

  /** The mod zip preconfigured with this farm's token. */
  downloadModPackage: async (token: string): Promise<{ blob: Blob; installId: string | null }> => {
    const response = await fetch('/api/ingest/mod-package', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
    return { blob: await response.blob(), installId: response.headers.get('X-Install-Id') }
  },

  getCatalog: async (): Promise<Catalog> => {
    const [fish, museum, villagers, cooking] = await Promise.all([
      request<Fish[]>('/api/catalog/fish'),
      request<MuseumItem[]>('/api/catalog/museum'),
      request<Villager[]>('/api/catalog/villagers'),
      request<CookingRecipe[]>('/api/catalog/cooking'),
    ])
    return { fish, museum, villagers, cooking }
  },
}
