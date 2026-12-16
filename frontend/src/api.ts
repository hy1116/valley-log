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
  /** Base skill levels; null when the data came from an older mod version. */
  skills?: Skills | null
  /** Items shipped at least once; null when the data came from an older mod version. */
  shipping?: CollectionProgress | null
  /** Recipes crafted at least once, and those learned; null when unknown. */
  crafting?: { crafted: CollectionProgress; knownIds: string[] } | null
  /** Adventurer's Guild goals in catalog order; null when unknown. */
  monsterGoals?: MonsterGoalProgress[] | null
  /** Profession ids the game uses (1 Tiller, 4 Artisan, 5 Agriculturist …); null when unknown. */
  professions?: number[] | null
}

export interface Skill {
  level: number
  /** Total experience points in the skill. */
  experience: number
}

export interface Skills {
  farming: Skill
  fishing: Skill
  foraging: Skill
  mining: Skill
  combat: Skill
  luck: Skill
}

export interface MonsterGoalProgress {
  id: string
  kills: number
  count: number
  complete: boolean
}

/** Valley weather, as the mod reports it. */
export type Weather = 'sunny' | 'rainy' | 'greenRain' | 'stormy' | 'snowy' | 'windy'

export type CommentItemType = 'fish' | 'museum' | 'cooking' | 'villagers' | 'shipping' | 'crafting' | 'bundleItems' | 'guides'

export interface Comment {
  id: string
  author: string
  body: string
  createdAt: string
}

export interface SaveProgress {
  gameVersion: string | null
  farmName: string | null
  date: GameDate
  museum: CollectionProgress
  farmers: FarmerProgress[]
  /** Shared by all farmers; null when the data came from an older mod version or a 1.5 save. */
  communityCenter?: CommunityCenterProgress | null
  /** Valley weather today; null when unknown. */
  weather?: Weather | null
  /** Game time on the hour (1400 = 2pm, 2500 = 1am); null for save imports. */
  timeOfDay?: number | null
  /** Objects held in inventories and chests: id → count per quality (normal, silver, gold, iridium); null when unknown. */
  itemsOwned?: Record<string, number[]> | null
  /** Ginger Island's golden walnuts, shared by all farmers; null when unknown. */
  goldenWalnuts?: GoldenWalnuts | null
  /** Planted crops grouped by crop and state; null when unknown. */
  crops?: PlantedCrop[] | null
  /** The farm's buildings and Robin's upgrades; null when unknown. */
  buildings?: BuildingsData | null
}

export interface BuildingsData {
  /** The host's farmhouse: 0 to 3 (kitchen, nursery, cellar). */
  houseUpgradeLevel: number
  houseUpgradeDaysLeft: number | null
  farm: FarmBuildingState[]
  pamHouse: boolean
  shortcuts: boolean
}

export interface FarmBuildingState {
  /** Building type as saves name it; while being built, what it will be. */
  type: string
  constructionDaysLeft: number | null
  /** Upgrade under way to the type that upgrades this one. */
  upgradeDaysLeft: number | null
}

/** A farm building Robin builds. */
export interface FarmBuilding {
  id: string
  name: string
  upgradeFrom: string | null
  price: number
  materials: { id: string; count: number }[]
}

/** Tilled tiles with the same crop in the same state, in one location. */
export interface PlantedCrop {
  /** Farm, Greenhouse or IslandWest (the Ginger Island farm). */
  location: string
  seedId: string
  harvestId: string | null
  /** Harvest name from the game, for modded crops; null for save imports. */
  name: string | null
  price: number | null
  tiles: number
  /** Days until harvest if watered daily (0 = ready); null when dead. */
  daysToHarvest: number | null
  /** Null for save imports: the catalog has it. */
  regrowDays: number | null
  /** Fertilizer item id(s) joined by "|"; null when none. */
  fertilizer: string | null
  watered: boolean
  dead: boolean
}

export interface GoldenWalnuts {
  /** Walnuts found so far (130 in the base game). */
  found: number
  /** Walnuts not spent yet. */
  held: number
  /** Walnuts found from sources that give a limited number, e.g. IslandFishing → 3 (of 5). */
  limitedDrops: Record<string, number> | null
}

export interface BundleItem {
  /** Unqualified item id, or "-1" for gold (then count is the amount). */
  id: string
  count: number
  /** 0 any, 1 silver, 2 gold, 4 iridium. */
  quality: number
  donated: boolean
  /** Display name from the game, when the mod sent one. */
  name: string | null
}

export interface Bundle {
  index: number
  /** Internal (English) name, e.g. "Spring Crops". */
  name: string
  displayName: string
  color: number
  /** Items needed; can be fewer than offered. */
  required: number
  donated: number
  complete: boolean
  reward: { type: string; id: string; count: number } | null
  items: BundleItem[]
}

export interface BundleRoom {
  /** Room name in the save, e.g. "Crafts Room". */
  id: string
  completed: number
  total: number
  bundles: Bundle[]
}

export interface CommunityCenterProgress {
  joja: boolean
  /** Bundles completed, not counting the bonus Abandoned Joja Mart room. */
  completed: number
  total: number
  rooms: BundleRoom[]
}

export interface InstalledMod {
  id: string
  name: string | null
  version: string | null
  author: string | null
  /** Number of its Nexus Mods page; null when unknown. */
  nexusId: number | null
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

/** How a farm grew, by in-game day, oldest first. Days the mod did not run are missing. */
export interface FarmHistory {
  days: HistoryDay[]
}

export interface HistoryDay {
  /** Days since spring 1 of year 1, which is 0. */
  day: number
  /** Total earned by the farm so far. */
  earned: number
  /** Earned from this day until the next recorded one, or until now; null when unknown. */
  income: number | null
  /** Days `income` covers: more than 1 when the following days are missing. */
  incomeDays: number
  museum: number
  /** Null when unknown. */
  bundles: number | null
  /** Since the record before, like the other "new" fields. */
  newMuseum: string[]
  /** Bundle indexes. */
  newBundles: number[]
  farmers: HistoryFarmer[]
}

export interface HistoryFarmer {
  uniqueId: number
  money: number
  fish: number
  cooking: number
  /** Null when unknown, like `shipping`. */
  crafting: number | null
  shipping: number | null
  hearts: number
  /** Villager id → hearts, for those that changed since the record before; everyone in the first one. */
  heartChanges: Record<string, number>
  /** There is no earlier record of this farmer, so nothing is "new". */
  first: boolean
  newFish: string[]
  newCooking: string[]
  newCrafting: string[]
  newShipping: string[]
  /** Skill → level reached. */
  newLevels: Record<string, number>
}

export interface CreatedFarm {
  farmId: string
  ingestToken: string
}

export interface GuestbookEntry {
  id: string
  author: string
  body: string
  /** The farm's in-game date when it was written. */
  date: GameDate
  createdAt: string
}

export interface Guestbook {
  /** No entries are taken; those there are stay. */
  closed: boolean
  entries: GuestbookEntry[]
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

// Details are generated from the game files (tools/CatalogGen): Korean names and how to obtain each entry.

export type SeasonId = 'spring' | 'summer' | 'fall' | 'winter'

export interface Source {
  kind: 'artifactSpot' | 'geode' | 'monster' | 'default' | 'friendship' | 'skill' | 'tv' | 'shop' | 'other'
  label: string
  /** Chance per dig or drop, 0–1. */
  chance?: number
}

interface BaseDetails {
  nameKo: string
  description?: string
}

export interface FishDetails extends BaseDetails {
  /** Base sell price. */
  price?: number
  difficulty?: number
  /** e.g. "06:00–19:00"; absent when the fish can be caught at any time. */
  times?: string[]
  seasons?: SeasonId[]
  weather?: 'sunny' | 'rainy' | 'any'
  minFishingLevel?: number
  crabPot?: 'ocean' | 'freshwater'
  /** Fishing spots; seasons absent means all year. */
  locations: { name: string; seasons?: SeasonId[] }[]
  notes?: string[]
}

export interface MuseumDetails extends BaseDetails {
  sources: Source[]
  notes?: string[]
}

export interface CookingDetails extends BaseDetails {
  ingredients: RecipeIngredient[]
  /** How to learn the recipe. */
  sources: Source[]
}

/** A way to get an item that bundles ask for. */
export interface BundleItemSource {
  kind: 'any' | 'crop' | 'tree' | 'forage' | 'artifactSpot' | 'tap' | 'animal' | 'machine' | 'craft' | 'other' | 'monster' | 'shop' | 'seedShop'
  label: string
  /** Absent when it works all year. */
  seasons?: SeasonId[]
  /** Chance per drop, 0–1. */
  chance?: number
}

export interface BundleItemDetails extends BaseDetails {
  /** English name; absent for categories such as "any egg". */
  name?: string
  price?: number
  /** Seasons it is grown or found in; absent when all year. */
  seasons?: SeasonId[]
  sources: BundleItemSource[]
}

export interface VillagerDetails {
  nameKo: string
  birthday?: { season: SeasonId; day: number }
  loves?: string[]
  likes?: string[]
  universalLoves?: string[]
  hates?: string[]
}

export interface ShippingDetails extends BaseDetails {
  price?: number
}

export interface RecipeIngredient {
  /** Unqualified object id; "-4" any fish, "-5" any egg, "-6" any milk, "-777" any wild seeds, "(BC)…" a machine. */
  id: string
  name: string
  count: number
}

export interface CraftingDetails {
  nameKo: string
  description?: string
  /** Items made per craft, when more than one. */
  yield?: number
  ingredients: RecipeIngredient[]
  sources: Source[]
}

export interface MonsterGoalDetails {
  nameKo: string
  targetsKo: string[]
  reward?: string
}

export type CropCategory = 'vegetable' | 'fruit' | 'flower' | 'other'

export interface Crop {
  /** Unqualified seed id. */
  id: string
  /** English name of the harvest. */
  name: string
  harvestId: string
  seasons: SeasonId[]
  /** Days in each growth phase; their sum is the days to the first harvest. */
  phaseDays: number[]
  /** Days between harvests after the first; 0 when harvested once. */
  regrowDays: number
  harvestMin: number
  harvestMax: number
  /** Chance of each further extra item, repeated while it succeeds. */
  extraHarvestChance: number
  /** Base sell price of the harvest. */
  price: number
  category: CropCategory
  trellis: boolean
  paddy: boolean
  /** Shop id (SeedShop, Joja, Sandy, EggFestival) → seed price. */
  seedPrices: Record<string, number>
}

export interface CropDetails {
  nameKo: string
  seedNameKo: string
}

export interface CatalogDetails {
  fish: Record<string, FishDetails>
  museum: Record<string, MuseumDetails>
  cooking: Record<string, CookingDetails>
  villagers: Record<string, VillagerDetails>
  shipping: Record<string, ShippingDetails>
  crafting: Record<string, CraftingDetails>
  monsters: Record<string, MonsterGoalDetails>
  crops: Record<string, CropDetails>
  buildings: Record<string, { nameKo: string }>
  /** Korean name of every object, by unqualified id. */
  items: Record<string, string>
  /** Korean bundle names by internal (English) name. */
  bundles: Record<string, string>
  /** What bundles ask for other than fish, dishes and museum items, by item id. */
  bundleItems: Record<string, BundleItemDetails>
  /** What bundles give, by type and id ("BO 12", "O 621"), with the recipe whose image shows it, if any. */
  bundleRewards: Record<string, { nameKo: string; recipe?: string }>
}

export interface Catalog {
  fish: Fish[]
  museum: MuseumItem[]
  villagers: Villager[]
  cooking: CookingRecipe[]
  shipping: { id: string; name: string }[]
  crafting: { id: string; name: string }[]
  monsters: MonsterGoal[]
  crops: Crop[]
  buildings: FarmBuilding[]
  details: CatalogDetails
}

export interface MonsterGoal {
  id: string
  name: string
  /** Internal monster names whose kills count. */
  targets: string[]
  count: number
}

/** An object's base sell price and where to buy it. */
export interface PriceEntry {
  nameKo: string
  name: string
  /** Base sell price; absent when unknown. */
  price?: number
  category?: string
  /** No price and no trade: the price is random. fromYear: sold from that year on. */
  shops?: { shop: string; price?: number; trade?: string; tradeCount?: number; fromYear?: number }[]
}

export interface GuideSummary {
  id: string
  category: string
  title: string
  author: string
  createdAt: string
  updatedAt: string
  comments: number
}

export interface Guide {
  id: string
  category: string
  title: string
  author: string
  body: string
  createdAt: string
  updatedAt: string
}

export type FeedbackCategory = 'bug' | 'idea' | 'other'

export interface GuidePage {
  items: GuideSummary[]
  page: number
  pageSize: number
  total: number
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

/** The latest mod without config.json: extracted over an installed mod, it keeps its settings and install id. */
export const MOD_UPDATE_URL = '/api/mod/update'

export const api = {
  getFarm: (farmId: string) => request<FarmView>(`/api/farms/${encodeURIComponent(farmId)}`),

  getHistory: (farmId: string) => request<FarmHistory>(`/api/farms/${encodeURIComponent(farmId)}/history`),

  /** Registers a farm. It goes by its name in the game. */
  createFarm: () => request<CreatedFarm>('/api/farms', { method: 'POST' }),

  importSave: (token: string, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return request<{ farmId: string; applied: boolean }>('/api/ingest/save', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    })
  },

  /** Replaces the farm's key, given the current one. */
  replaceKey: (farmId: string, token: string) =>
    request<{ ingestToken: string }>(`/api/ingest/key?farmId=${encodeURIComponent(farmId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  getGuestbook: (farmId: string) => request<Guestbook>(`/api/farms/${encodeURIComponent(farmId)}/guestbook`),

  /** Returns the entry and the token its writer needs to delete it later. */
  writeGuestbook: (farmId: string, author: string, body: string) =>
    request<{ entry: GuestbookEntry; deleteToken: string }>(`/api/farms/${encodeURIComponent(farmId)}/guestbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author, body }),
    }),

  /** Needs the writer's token or the owner's. */
  deleteGuestbookEntry: async (farmId: string, id: string, deleteToken?: string, ownerToken?: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/guestbook/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        ...(deleteToken ? { 'X-Delete-Token': deleteToken } : {}),
        ...(ownerToken ? { 'X-Guestbook-Owner': ownerToken } : {}),
      },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  setGuestbookClosed: async (farmId: string, closed: boolean, ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/guestbook/closed`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Guestbook-Owner': ownerToken },
      body: JSON.stringify({ closed }),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** Trades the farm's key for a token that only manages its guestbook. */
  addGuestbookOwner: (farmId: string, key: string) =>
    request<{ ownerToken: string }>(`/api/ingest/guestbook-owner?farmId=${encodeURIComponent(farmId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
    }),

  /** The mod zip preconfigured with this farm's token. */
  downloadModPackage: async (token: string): Promise<{ blob: Blob; installId: string | null }> => {
    const response = await fetch('/api/ingest/mod-package', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
    return { blob: await response.blob(), installId: response.headers.get('X-Install-Id') }
  },

  /** Version of the mod this server hands out; null if the server has no mod build. */
  getLatestModVersion: () => request<{ version: string | null }>('/api/mod/latest').then((r) => r.version, () => null),

  getComments: (type: CommentItemType, itemId: string) =>
    request<Comment[]>(`/api/comments/${type}/${encodeURIComponent(itemId)}`),

  /** Returns the comment and the token needed to delete it later. */
  postComment: (type: CommentItemType, itemId: string, author: string, body: string) =>
    request<{ comment: Comment; deleteToken: string }>(`/api/comments/${type}/${encodeURIComponent(itemId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author, body }),
    }),

  deleteComment: async (id: string, deleteToken: string) => {
    const response = await fetch(`/api/comments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-Delete-Token': deleteToken },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  listGuides: (category: string, q: string, page: number) => {
    const params = new URLSearchParams({ page: String(page) })
    if (category) params.set('category', category)
    if (q) params.set('q', q)
    return request<GuidePage>(`/api/guides?${params}`)
  },

  getGuide: (id: string) => request<Guide>(`/api/guides/${encodeURIComponent(id)}`),

  /** Returns the guide and the token needed to edit or delete it later. */
  createGuide: (guide: { category: string; title: string; author: string; body: string }) =>
    request<{ guide: Guide; editToken: string }>('/api/guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(guide),
    }),

  updateGuide: (id: string, editToken: string, change: { category: string; title: string; body: string }) =>
    request<Guide>(`/api/guides/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Edit-Token': editToken },
      body: JSON.stringify(change),
    }),

  deleteGuide: async (id: string, editToken: string) => {
    const response = await fetch(`/api/guides/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-Edit-Token': editToken },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** Prices by unqualified item id; only the price search needs them. */
  /** Sends a message only the operator can read; {@code page} is the path it is about. */
  sendFeedback: async (message: { category: FeedbackCategory; body: string; contact: string | null; page: string | null }) => {
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  getPrices: () => request<Record<string, PriceEntry>>('/api/catalog/prices'),

  getCatalog: async (): Promise<Catalog> => {
    const [fish, museum, villagers, cooking, shipping, crafting, monsters, crops, buildings, details] = await Promise.all([
      request<Fish[]>('/api/catalog/fish'),
      request<MuseumItem[]>('/api/catalog/museum'),
      request<Villager[]>('/api/catalog/villagers'),
      request<CookingRecipe[]>('/api/catalog/cooking'),
      request<Catalog['shipping']>('/api/catalog/shipping'),
      request<Catalog['crafting']>('/api/catalog/crafting'),
      request<MonsterGoal[]>('/api/catalog/monsters'),
      request<Crop[]>('/api/catalog/crops'),
      request<FarmBuilding[]>('/api/catalog/buildings'),
      request<CatalogDetails>('/api/catalog/details'),
    ])
    return { fish, museum, villagers, cooking, shipping, crafting, monsters, crops, buildings, details }
  },
}
