// 타입은 Spring Boot API(com.valleylog.*)와 같게 맞춘다.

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
  /** 한 번 이상 만든 요리. */
  cooked: CollectionProgress
  /** 배운 레시피의 카탈로그 id. */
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
  /** 기본 기술 레벨. 오래된 모드가 보낸 데이터면 null. */
  skills?: Skills | null
  /** 한 번 이상 출하한 아이템. 오래된 모드가 보낸 데이터면 null. */
  shipping?: CollectionProgress | null
  /** 한 번 이상 제작한 레시피와 배운 레시피. 모르면 null. */
  crafting?: { crafted: CollectionProgress; knownIds: string[] } | null
  /** 모험가 길드 목표, 카탈로그 순서. 모르면 null. */
  monsterGoals?: MonsterGoalProgress[] | null
  /** 게임이 쓰는 직업 id(1 경작인, 4 장인, 5 농경학자 …). 모르면 null. */
  professions?: number[] | null
  /** 얻은 특별 아이템과 능력. 모르면 null(1.7.0까지의 모드). */
  powers: CollectionProgress | null
  /** 일지에 있는 퀘스트. 모르면 null(1.10.0까지의 모드, 세이브를 가져온 경우). */
  quests: Quest[] | null
  /** 읽은 비밀 쪽지와 일지 조각의 번호. 모르면 null(1.11.0까지의 모드). */
  secretNotes: number[] | null
  /** 카탈로그 순서. */
  achievements: AchievementProgress[]
  /** 잡은 적 있는 SaveProgress.modFish의 물고기. 그 목록을 모르면 null. */
  modFishCaught?: string[] | null
  /** 카탈로그에 없는(다른 모드의) 주민의 호감도. 위의 하트 합계에 넣지 않는다. 모르면 null(1.15.0까지의 모드, 세이브). */
  modFriendships?: Friendship[] | null
  /** 도구 업그레이드 단계. 모르면 null(모드 1.16.0까지). */
  tools?: Tools | null
  /** 다섯 기술이 모두 10레벨이 된 뒤 쌓은 마스터리 경험치. 모르면 null(모드 1.17.0까지, 1.5 세이브). */
  masteryExperience?: number | null
}

/** 글은 플레이어의 게임 언어로 되어 있다. */
export interface Quest {
  /** 특별 주문, 도움 필요함 요청, 그 밖의 퀘스트. */
  kind: 'special' | 'daily' | 'story'
  title: string
  description: string | null
  /** 특별 주문이 아니면 수가 글에 들어 있어서 count와 total이 null이다. */
  objectives: { text: string; count: number | null; total: number | null }[]
  /** 기한까지 남은 일수(1 = 오늘까지). 기한이 없거나 끝낸 퀘스트면 null. */
  daysLeft: number | null
  moneyReward: number | null
  /** 끝냈지만 일지에서 보상을 아직 받지 않았다. */
  complete: boolean
}

export interface AchievementProgress {
  id: string
  /** 게임이 업적을 줬다. 모르면 null(1.6.0까지의 모드). */
  achieved: boolean | null
  /** 지금까지 한 수와 필요한 수. 셀 수 없거나 모르면 둘 다 null. */
  current: number | null
  target: number | null
}

export interface Skill {
  level: number
  /** 이 기술의 총 경험치. */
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

/** 모드가 알려 주는 마을 날씨. */
export type Weather = 'sunny' | 'rainy' | 'greenRain' | 'stormy' | 'snowy' | 'windy'

export type CommentItemType = 'fish' | 'museum' | 'cooking' | 'villagers' | 'shipping' | 'crafting' | 'bundleItems' | 'guides'

export interface Comment {
  id: string
  /** 쓸 때의 농장 이름. 예전 댓글은 닉네임이다. */
  author: string
  body: string
  createdAt: string
  /** 답글이 남아 있어서 자리만 남긴 댓글. 이름과 내용은 비어 있다. */
  deleted: boolean
  /** 오래된 순서. 답글이면 비어 있다. */
  replies: Comment[]
}

export interface SaveProgress {
  gameVersion: string | null
  farmName: string | null
  date: GameDate
  museum: CollectionProgress
  farmers: FarmerProgress[]
  /** 모든 농부가 함께 쓴다. 오래된 모드나 1.5 세이브의 데이터면 null. */
  communityCenter?: CommunityCenterProgress | null
  /** 오늘 마을 날씨. 모르면 null. */
  weather?: Weather | null
  /** 정시 단위의 게임 시각(1400 = 오후 2시, 2500 = 새벽 1시). 세이브를 가져왔으면 null. */
  timeOfDay?: number | null
  /** 소지품과 상자에 있는 아이템: id → 품질별 개수(일반, 은, 금, 이리듐). 모르면 null. */
  itemsOwned?: Record<string, number[]> | null
  /** 진저섬의 황금 호두. 모든 농부가 함께 쓴다. 모르면 null. */
  goldenWalnuts?: GoldenWalnuts | null
  /** 심은 작물을 종류와 상태별로 묶은 것. 모르면 null. */
  crops?: PlantedCrop[] | null
  /** 농장 건물과 로빈의 업그레이드. 모르면 null. */
  buildings?: BuildingsData | null
  /** 사막과 진저섬에 갈 수 있는지. 모르면 null. */
  unlockedAreas?: UnlockedAreas | null
  /** 과일나무를 종류와 상태별로 묶은 것. 모르면 null(모드 1.12.0까지). */
  fruitTrees?: PlantedFruitTree[] | null
  /** 거대 작물을 종류별로 센 것. 모르면 null(모드 1.12.0까지). */
  giantCrops?: GiantCropGroup[] | null
  /** 가진 아이템 중 서버가 모르는(다른 모드의) 아이템의 게임 속 이름. 모르면 null. */
  itemNames?: Record<string, string> | null
  /** itemsOwned를 넣어 둔 곳마다 나눠 센 것. 모르면 null(세이브 파일, 1.12.0까지의 모드). */
  storages?: ItemStorage[] | null
  /** 박물관 도서관에 모은 잃어버린 책의 수. 모든 농부가 함께 모은다. 모르면 null(모드 1.13.0까지). */
  lostBooksFound?: number | null
  /** 게임의 물고기 도감에 들지만 카탈로그에 없는(다른 모드의) 물고기: id → 게임 속 이름. 모르면 null(모드 1.14.0까지, 세이브 파일). */
  modFish?: Record<string, string> | null
  /** 카탈로그에 없는(다른 모드의) 작물. name은 게임 속 수확물 이름이다. 모르면 null(모드 1.14.0까지, 세이브 파일). */
  modCrops?: Crop[] | null
  /** 이번 계절에 서적상이 오는 날. 모르면 null(모드 1.16.0까지, 세이브 파일). */
  booksellerDays?: number[] | null
  /** 모은 희귀한 허수아비의 id. 모르면 null(모드 1.17.0까지). */
  rarecrows?: string[] | null
}

/** 한 장소에서 같은 종류가 같은 상태인 과일나무. */
export interface PlantedFruitTree {
  location: string
  /** 묘목 id. 1.5 세이브면 null. */
  treeId: string | null
  fruitId: string | null
  /** 모드 나무를 위해 게임에서 가져온 열매 이름. 세이브를 가져왔으면 null. */
  name: string | null
  price: number | null
  trees: number
  /** 다 자랄 때까지 남은 일수. 다 자랐으면 0. */
  daysToMature: number
  /** 한 그루에 지금 달린 열매. */
  fruits: number
  /** 0 일반, 1 은, 2 금, 3 이리듐. */
  quality: number
}

export interface GiantCropGroup {
  location: string
  /** 게임 Data/GiantCrops의 키. 예: "Cauliflower". */
  cropId: string
  harvestId: string | null
  count: number
}

/** 아이템을 넣어 두는 곳 하나. 보관함을 함께 쓰는 주니모 상자들은 하나로 온다. */
export interface ItemStorage {
  /** inventory(소지품), fridge(냉장고, 미니 냉장고), junimo(주니모 상자), chest(그 밖의 상자). 다른 값이 올 수도 있다. */
  kind: string
  /** 게임 속 장소 이름. 소지품과 주니모 상자는 null. */
  place: string | null
  x: number | null
  y: number | null
  /** 플레이어가 고른 상자 색("#rrggbb"). 고르지 않았으면 null. */
  color: string | null
  /** 소지품이면 농부 이름, 상자면 게임 속 상자 종류(예: "큰 상자"). */
  name: string | null
  /** id → 개수(품질 합계). */
  items: Record<string, number>
}

export interface UnlockedAreas {
  desert: boolean | null
  island: boolean | null
}

export interface BuildingsData {
  /** 호스트의 농가: 0~3(부엌, 아기방, 지하실). */
  houseUpgradeLevel: number
  houseUpgradeDaysLeft: number | null
  farm: FarmBuildingState[]
  pamHouse: boolean
  shortcuts: boolean
}

export interface FarmBuildingState {
  /** 세이브에 쓰인 건물 종류. 짓는 중이면 완성될 종류. */
  type: string
  constructionDaysLeft: number | null
  /** 이 건물을 다음 단계로 올리는 업그레이드가 진행 중인지. */
  upgradeDaysLeft: number | null
}

/** 로빈이 짓는 농장 건물. */
export interface FarmBuilding {
  id: string
  name: string
  upgradeFrom: string | null
  price: number
  materials: { id: string; count: number }[]
}

/** 한 장소에서 같은 작물이 같은 상태로 자라는 밭. */
export interface PlantedCrop {
  /** Farm, Greenhouse 또는 IslandWest(진저섬 농장). */
  location: string
  seedId: string
  harvestId: string | null
  /** 모드 작물을 위해 게임에서 가져온 수확물 이름. 세이브를 가져왔으면 null. */
  name: string | null
  price: number | null
  tiles: number
  /** 매일 물을 줄 때 수확까지 남은 일수(0 = 수확 가능). 시들었으면 null. */
  daysToHarvest: number | null
  /** 세이브를 가져왔으면 null. 이때는 카탈로그에 있다. */
  regrowDays: number | null
  /** 비료 아이템 id. 여러 개면 "|"로 잇는다. 없으면 null. */
  fertilizer: string | null
  watered: boolean
  dead: boolean
}

export interface GoldenWalnuts {
  /** 지금까지 찾은 호두(기본 게임은 130개). */
  found: number
  /** 아직 쓰지 않은 호두. */
  held: number
  /** 개수가 정해진 곳에서 찾은 호두. 예: IslandFishing → 3(5개 중). */
  limitedDrops: Record<string, number> | null
  /** 한 번씩 얻는 자리 중 찾은 곳의 키(walnuts.ts). 모르면 null(1.9.0까지의 모드). */
  collected?: string[] | null
}

export interface BundleItem {
  /** 접두사 없는 아이템 id. 골드면 "-1"이고 이때 count가 금액이다. */
  id: string
  count: number
  /** 0 아무거나, 1 은, 2 금, 4 이리듐. */
  quality: number
  donated: boolean
  /** 모드가 보냈을 때만 있는, 게임 속 표시 이름. */
  name: string | null
}

export interface Bundle {
  index: number
  /** 내부(영어) 이름. 예: "Spring Crops". */
  name: string
  displayName: string
  color: number
  /** 필요한 아이템 수. 고를 수 있는 것보다 적을 수 있다. */
  required: number
  donated: number
  complete: boolean
  reward: { type: string; id: string; count: number } | null
  items: BundleItem[]
}

export interface BundleRoom {
  /** 세이브에 쓰인 방 이름. 예: "Crafts Room". */
  id: string
  completed: number
  total: number
  bundles: Bundle[]
}

export interface CommunityCenterProgress {
  joja: boolean
  /** 완료한 꾸러미 수. 추가 방인 버려진 조자마트는 세지 않는다. */
  completed: number
  total: number
  rooms: BundleRoom[]
}

export interface InstalledMod {
  id: string
  name: string | null
  version: string | null
  author: string | null
  /** Nexus Mods 페이지 번호. 모르면 null. */
  nexusId: number | null
}

export interface FarmView {
  id: string
  name: string | null
  lastCapturedAt: string | null
  lastReceivedAt: string | null
  progress: SaveProgress | null
  /** 모드가 보낸 데이터일 때만 있다. */
  smapiVersion: string | null
  /** 호스트에 설치된 SMAPI 모드. 모르면 null. */
  mods: InstalledMod[] | null
  /** 마지막 데이터를 보낸 모드의 다운로드. */
  installId: string | null
  /** 최신 농장 사진. 모드 1.8.0부터 보낸다. 아직 없거나 주인이 껐으면 null. */
  photo: FarmPhoto | null
  /** 주인이 사진을 껐다. */
  photoOff: boolean
  /** 주인이 비공개로 돌린 탭. 주인이 아닌 브라우저는 그 탭의 데이터(보관함, 모드 목록, 목표)를 받지 않는다. */
  privateSections: string[]
}

export interface FarmPhoto {
  /** 찍었을 때의 농장 속 날짜. */
  date: GameDate
  receivedAt: string
}

/** 사진의 주소. 사진이 바뀌면 주소도 바뀌어서 브라우저가 옛 사진을 보여 주지 않는다. */
export const farmPhotoUrl = (farmId: string, photo: FarmPhoto) =>
  `/api/farms/${encodeURIComponent(farmId)}/photo?v=${encodeURIComponent(photo.receivedAt)}`

/** 게임 속 날짜별 농장 성장 기록, 오래된 순. 모드가 돌지 않은 날은 빠져 있다. */
export interface FarmHistory {
  days: HistoryDay[]
}

export interface HistoryDay {
  /** 1년차 봄 1일을 0으로 센 일수. */
  day: number
  /** 농장이 지금까지 번 총액. */
  earned: number
  /** 이날부터 다음 기록(없으면 지금)까지 번 돈. 모르면 null. */
  income: number | null
  /** `income`이 포함하는 일수. 다음 날들의 기록이 없으면 1보다 크다. */
  incomeDays: number
  museum: number
  /** 모르면 null. */
  bundles: number | null
  /** 다른 "new" 필드처럼 바로 앞 기록 이후의 변화. */
  newMuseum: string[]
  /** 꾸러미 번호. */
  newBundles: number[]
  farmers: HistoryFarmer[]
}

export interface HistoryFarmer {
  uniqueId: number
  money: number
  fish: number
  cooking: number
  /** `shipping`처럼 모르면 null. */
  crafting: number | null
  shipping: number | null
  hearts: number
  /** 주민 id → 하트. 앞 기록 이후 바뀐 주민만 담고, 첫 기록에는 모두 담는다. */
  heartChanges: Record<string, number>
  /** 이 농부의 앞 기록이 없어서 "새로" 한 것도 없다. */
  first: boolean
  newFish: string[]
  newCooking: string[]
  newCrafting: string[]
  newShipping: string[]
  /** 기술 → 도달한 레벨. */
  newLevels: Record<string, number>
}

export interface CreatedFarm {
  farmId: string
  ingestToken: string
}

export interface GuestbookEntry {
  id: string
  /** 글쓴이의 농장 이름. 예전 글은 닉네임이다. */
  author: string
  body: string
  /** 글을 쓸 때의 농장 속 날짜. */
  date: GameDate
  createdAt: string
}

export interface Guestbook {
  /** 새 글을 받지 않는다. 이미 있는 글은 남는다. */
  closed: boolean
  entries: GuestbookEntry[]
}

/** 농장 주인이 정한 목표. */
export interface Goal {
  id: string
  farmerId: number
  /** 대시보드의 섹션과 그 안의 항목 id. */
  section: string
  itemId: string
  createdAt: string
  /** 서버가 달성을 확인한 시각과 그때의 게임 속 날짜. 아직이면 null. */
  doneAt: string | null
  doneDate: GameDate | null
  /** 숫자 목표(section = "count")가 도달할 숫자. 항목 목표는 null. */
  target: number | null
  /** 직접 적은 목표(section = "custom")의 내용. 주인이 직접 체크한다. 다른 목표는 null. */
  title?: string | null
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

// 상세 정보는 게임 파일에서 만든다(tools/CatalogGen). 한국어 이름과 얻는 방법이 들어 있다.

export type SeasonId = 'spring' | 'summer' | 'fall' | 'winter'

export interface Source {
  kind: 'artifactSpot' | 'geode' | 'monster' | 'default' | 'friendship' | 'skill' | 'tv' | 'shop' | 'other'
  label: string
  /** 땅을 파거나 드롭될 때마다의 확률, 0~1. */
  chance?: number
}

interface BaseDetails {
  nameKo: string
  description?: string
}

export interface FishDetails extends BaseDetails {
  /** 기본 판매가. */
  price?: number
  difficulty?: number
  /** 예: "06:00–19:00". 아무 때나 잡히면 없다. */
  times?: string[]
  seasons?: SeasonId[]
  weather?: 'sunny' | 'rainy' | 'any'
  minFishingLevel?: number
  crabPot?: 'ocean' | 'freshwater'
  /** 낚시 장소. seasons가 없으면 일 년 내내다. */
  locations: { name: string; seasons?: SeasonId[] }[]
  notes?: string[]
}

export interface MuseumDetails extends BaseDetails {
  sources: Source[]
  notes?: string[]
}

export interface CookingDetails extends BaseDetails {
  ingredients: RecipeIngredient[]
  /** 레시피를 배우는 방법. */
  sources: Source[]
}

/** 꾸러미에 필요한 아이템을 얻는 방법 하나. */
export interface BundleItemSource {
  kind: 'any' | 'crop' | 'tree' | 'forage' | 'artifactSpot' | 'tap' | 'animal' | 'machine' | 'craft' | 'other' | 'monster' | 'shop' | 'seedShop'
  label: string
  /** 일 년 내내 되면 없다. */
  seasons?: SeasonId[]
  /** 드롭될 때마다의 확률, 0~1. */
  chance?: number
}

export interface BundleItemDetails extends BaseDetails {
  /** 영어 이름. "아무 달걀" 같은 분류에는 없다. */
  name?: string
  price?: number
  /** 자라거나 찾을 수 있는 계절. 일 년 내내면 없다. */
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
  /** 접두사 없는 아이템 id. "-4" 아무 물고기, "-5" 아무 달걀, "-6" 아무 우유, "-777" 아무 야생 씨앗, "(BC)…" 기계. */
  id: string
  name: string
  count: number
}

export interface CraftingDetails {
  nameKo: string
  description?: string
  /** 한 번 제작할 때 나오는 개수. 1개보다 많을 때만 있다. */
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
  /** 접두사 없는 씨앗 id. */
  id: string
  /** 수확물의 영어 이름. */
  name: string
  harvestId: string
  seasons: SeasonId[]
  /** 성장 단계별 일수. 모두 더하면 첫 수확까지의 일수다. */
  phaseDays: number[]
  /** 첫 수확 뒤 다음 수확까지의 일수. 한 번만 수확하면 0. */
  regrowDays: number
  harvestMin: number
  harvestMax: number
  /** 추가 수확이 나올 확률. 성공하는 동안 되풀이한다. */
  extraHarvestChance: number
  /** 수확물의 기본 판매가. */
  price: number
  category: CropCategory
  trellis: boolean
  paddy: boolean
  /** 상점 id(SeedShop, Joja, Sandy, EggFestival) → 씨앗 가격. */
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
  /** hats: 달성하면 모자 쥐가 파는 모자. */
  achievements: Record<string, { nameKo: string; descriptionKo: string; hats: string[] }>
  powers: Record<string, { nameKo: string; descriptionKo: string; sourceKo: string }>
  crops: Record<string, CropDetails>
  buildings: Record<string, { nameKo: string }>
  /** 접두사 없는 id로 찾는 모든 아이템의 한국어 이름. */
  items: Record<string, string>
  /** 내부(영어) 이름으로 찾는 꾸러미의 한국어 이름. */
  bundles: Record<string, string>
  /** 꾸러미가 요구하는 것 중 물고기·요리·박물관 아이템이 아닌 것, 아이템 id별. */
  bundleItems: Record<string, BundleItemDetails>
  /** 꾸러미 보상, 종류와 id별("BO 12", "O 621"). 이미지를 대신 쓸 레시피가 있으면 함께 담는다. */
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
  achievements: Achievement[]
  powers: Power[]
  crops: Crop[]
  buildings: FarmBuilding[]
  details: CatalogDetails
}

export interface Power {
  id: string
  group: 'ITEM' | 'BOOK' | 'MASTERY'
  /** 호스트가 얻으면 모든 농부가 얻는다. */
  shared: boolean
}

export interface Achievement {
  id: string
  name: string
  /** 게임이 달성하기 전에는 무엇인지 알려 주지 않는다. */
  hidden: boolean
  /** 무엇을 세는지. 셀 수 없으면 null. 총 수익만 단위가 달라서 구분한다. */
  metric: string | null
}

export interface MonsterGoal {
  id: string
  name: string
  /** 처치 수를 세는 몬스터의 내부 이름. */
  targets: string[]
  count: number
}

/** 아이템의 기본 판매가와 파는 곳. */
export interface PriceEntry {
  nameKo: string
  name: string
  /** 기본 판매가. 모르면 없다. */
  price?: number
  category?: string
  /** 가격도 교환품도 없으면 가격이 무작위다. fromYear: 그 해부터 판다. */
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

/** 이 브라우저에서 보낸 피드백. 답변이 아직 없으면 reply와 repliedAt이 null. */
export interface MyFeedback { id: string; body: string; createdAt: string; reply: string | null; repliedAt: string | null }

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
      // JSON 오류 응답이 아님
    }
    throw new ApiError(response.status, detail)
  }
  return response.json() as Promise<T>
}

/** config.json이 없는 최신 모드. 설치된 모드 위에 풀면 설정과 설치 ID가 그대로 남는다. */
export const MOD_UPDATE_URL = '/api/mod/update'

export const api = {
  /** 주인 토큰을 주면 비공개로 돌린 탭의 데이터도 받는다. */
  getFarm: (farmId: string, ownerToken?: string | null) =>
    request<FarmView>(`/api/farms/${encodeURIComponent(farmId)}`, ownerToken ? { headers: { 'X-Farm-Owner': ownerToken } } : undefined),

  getHistory: (farmId: string) => request<FarmHistory>(`/api/farms/${encodeURIComponent(farmId)}/history`),

  /** 농장을 등록한다. 이름은 게임 속 이름을 따른다. */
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

  /** 지금 열쇠를 받아 농장 열쇠를 바꾼다. */
  replaceKey: (farmId: string, token: string) =>
    request<{ ingestToken: string }>(`/api/ingest/key?farmId=${encodeURIComponent(farmId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  getGuestbook: (farmId: string) => request<Guestbook>(`/api/farms/${encodeURIComponent(farmId)}/guestbook`),

  /** 글쓴이의 농장(writerId) 이름으로 쓴다. 방명록 글과, 나중에 글쓴이가 지울 때 필요한 토큰을 돌려준다. */
  writeGuestbook: (farmId: string, writerId: string, ownerToken: string, body: string) =>
    request<{ entry: GuestbookEntry; deleteToken: string }>(`/api/farms/${encodeURIComponent(farmId)}/guestbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ writerId, body }),
    }),

  /** 글쓴이나 주인의 토큰이 필요하다. */
  deleteGuestbookEntry: async (farmId: string, id: string, deleteToken?: string, ownerToken?: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/guestbook/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        ...(deleteToken ? { 'X-Delete-Token': deleteToken } : {}),
        ...(ownerToken ? { 'X-Farm-Owner': ownerToken } : {}),
      },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  setGuestbookClosed: async (farmId: string, closed: boolean, ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/guestbook/closed`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ closed }),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** 이름이 null이면 게임 속 이름으로 돌아간다. */
  renameFarm: async (farmId: string, name: string | null, ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/name`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ name }),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** 목록에 없는 탭은 공개된다. */
  setPrivateSections: async (farmId: string, sections: string[], ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/private-sections`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ sections }),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** 끄면 저장된 사진도 지워진다. */
  setPhotoOff: async (farmId: string, off: boolean, ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/photo/off`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ off }),
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** 농장 열쇠를 방명록과 목표를 관리하고 글을 쓰는 주인 토큰으로 바꿔 준다. */
  addOwner: (farmId: string, key: string) =>
    request<{ ownerToken: string }>(`/api/ingest/owner?farmId=${encodeURIComponent(farmId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
    }),

  /** 게임에서 열 때 주소에 붙어 온 1회용 코드를 주인 토큰으로 바꿔 준다. */
  redeemOwnerCode: (farmId: string, code: string) =>
    request<{ ownerToken: string }>(`/api/farms/${encodeURIComponent(farmId)}/owner`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }),

  /** 목표 탭이 비공개면 주인 토큰이 있어야 목록을 받는다. */
  getGoals: (farmId: string, ownerToken?: string | null) =>
    request<Goal[]>(`/api/farms/${encodeURIComponent(farmId)}/goals`, ownerToken ? { headers: { 'X-Farm-Owner': ownerToken } } : undefined),

  addGoal: (farmId: string, goal: { farmerId: number; section: string; itemId?: string; target?: number; title?: string }, ownerToken: string) =>
    request<Goal>(`/api/farms/${encodeURIComponent(farmId)}/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify(goal),
    }),

  setGoalDone: (farmId: string, id: string, done: boolean, ownerToken: string) =>
    request<Goal>(`/api/farms/${encodeURIComponent(farmId)}/goals/${encodeURIComponent(id)}/done`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ done }),
    }),

  deleteGoal: async (farmId: string, id: string, ownerToken: string) => {
    const response = await fetch(`/api/farms/${encodeURIComponent(farmId)}/goals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-Farm-Owner': ownerToken },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
  },

  /** 이 농장의 토큰이 미리 설정된 모드 zip. */
  downloadModPackage: async (token: string): Promise<{ blob: Blob; installId: string | null }> => {
    const response = await fetch('/api/ingest/mod-package', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) throw new ApiError(response.status, response.statusText)
    return { blob: await response.blob(), installId: response.headers.get('X-Install-Id') }
  },

  /** 이 서버가 나눠 주는 모드 버전. 모드 빌드가 없으면 null. */
  getLatestModVersion: () => request<{ version: string | null }>('/api/mod/latest').then((r) => r.version, () => null),

  getComments: (type: CommentItemType, itemId: string) =>
    request<Comment[]>(`/api/comments/${type}/${encodeURIComponent(itemId)}`),

  /** 농장의 이름으로 쓴다. parentId가 있으면 그 댓글의 답글이다. 댓글과, 나중에 지울 때 필요한 토큰을 돌려준다. */
  postComment: (type: CommentItemType, itemId: string, farmId: string, ownerToken: string, body: string, parentId: string | null) =>
    request<{ comment: Comment; deleteToken: string }>(`/api/comments/${type}/${encodeURIComponent(itemId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
      body: JSON.stringify({ farmId, parentId, body }),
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

  /** 공략과, 나중에 고치거나 지울 때 필요한 토큰을 돌려준다. */
  createGuide: (guide: { category: string; title: string; farmId: string; body: string }, ownerToken: string) =>
    request<{ guide: Guide; editToken: string }>('/api/guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Farm-Owner': ownerToken },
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

  /** 접두사 없는 아이템 id별 가격. 가격 검색에서만 쓴다. */
  /** 운영자만 읽을 수 있는 메시지를 보낸다. {@code page}는 관련된 페이지의 경로다. 답변을 읽을 때 필요한 토큰을 돌려준다. */
  sendFeedback: (message: { category: FeedbackCategory; body: string; contact: string | null; page: string | null }) =>
    request<{ id: string; token: string }>('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    }),

  getMyFeedback: (tokens: string[]) =>
    request<MyFeedback[]>('/api/feedback/mine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens }),
    }),

  getPrices: () => request<Record<string, PriceEntry>>('/api/catalog/prices'),

  getCatalog: async (): Promise<Catalog> => {
    const [fish, museum, villagers, cooking, shipping, crafting, monsters, achievements, powers, crops, buildings, details] = await Promise.all([
      request<Fish[]>('/api/catalog/fish'),
      request<MuseumItem[]>('/api/catalog/museum'),
      request<Villager[]>('/api/catalog/villagers'),
      request<CookingRecipe[]>('/api/catalog/cooking'),
      request<Catalog['shipping']>('/api/catalog/shipping'),
      request<Catalog['crafting']>('/api/catalog/crafting'),
      request<MonsterGoal[]>('/api/catalog/monsters'),
      request<Achievement[]>('/api/catalog/achievements'),
      request<Power[]>('/api/catalog/powers'),
      request<Crop[]>('/api/catalog/crops'),
      request<FarmBuilding[]>('/api/catalog/buildings'),
      request<CatalogDetails>('/api/catalog/details'),
    ])
    return { fish, museum, villagers, cooking, shipping, crafting, monsters, achievements, powers, crops, buildings, details }
  },
}

export type ToolKind = 'hoe' | 'pickaxe' | 'axe' | 'wateringCan' | 'pan' | 'trashCan'

/**
 * 클린트가 업그레이드하는 도구의 단계: 0 기본, 1 구리, 2 강철, 3 금, 4 이리듐. 선광 냄비는 1부터다.
 * 소지품에 없는 도구(클린트에게 맡긴 것도)는 null이다.
 */
export interface Tools {
  hoe: number | null
  pickaxe: number | null
  axe: number | null
  wateringCan: number | null
  pan: number | null
  trashCan: number
  /** 클린트에게 맡긴 도구. level은 끝나면 될 단계, daysLeft가 0이면 찾으러 가면 된다. */
  upgrading: { tool: ToolKind; level: number; daysLeft: number } | null
}
