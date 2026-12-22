import { Archive, ArrowRight, Cake, Check, ChevronLeft, ChevronRight, Clock, Coins, CookingPot, Download, ExternalLink, Fish, Gift, Hammer, Heart, Backpack, Landmark, Lock, Megaphone, Menu, MessageSquare, Nut, Package, Puzzle, Search, Smartphone, Sparkles, Sprout, StickyNote, Swords, TrendingUp, Trophy, Truck, Wheat, X, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useParams, useSearchParams } from 'react-router'
import { ApiError, MOD_UPDATE_URL, api, farmPhotoUrl, type Catalog, type FarmerProgress, type Friendship, type InstalledMod, type Power, type SaveProgress } from '../api'
import Brand from '../components/Brand'
import TopBanners from '../components/TopBanners'
import Filters from '../components/Filters'
import { STATUS_FILTERS, matches, type StatusFilter } from '../filters'
import ItemDetail, { type DetailSection } from './ItemDetail'
import { isInstalledApp, useAppManifestStart } from '../appInstall'
import BuildingsSection from '../components/BuildingsSection'
import { buildingStatuses } from '../buildings'
import CompareSection from '../components/CompareSection'
import FarmName from '../components/FarmName'
import FarmingSection from '../components/FarmingSection'
import GrowthSection from '../components/GrowthSection'
import { GoalsSection } from '../components/Goals'
import Guestbook from '../components/Guestbook'
import CalendarSection from '../components/CalendarSection'
import SecretNotesSection from '../components/SecretNotesSection'
import { TOTAL_NOTES, readNotes } from '../secretNotes'
import StorageSection from '../components/StorageSection'
import GuideBoard from '../components/GuideBoard'
import QuestsSection from '../components/QuestsSection'
import PricesSection from '../components/PricesSection'
import FriendshipList from '../components/FriendshipList'
import WalnutsSection from '../components/WalnutsSection'
import { TOTAL_WALNUTS } from '../walnuts'
import ListImage, { ImageCredit } from '../components/ListImage'
import ItemGrid, { type Item } from '../components/ItemGrid'
import InstallProblems, { SendLog } from '../components/InstallProblems'
import InstallSteps from '../components/InstallSteps'
import NewFarmSetup from '../components/NewFarmSetup'
import MissionLine from '../components/MissionLine'
import LiveBadge from '../components/LiveBadge'
import BundlesSection from '../components/BundlesSection'
import ModUpdate, { KeepFolder } from '../components/ModUpdate'
import LostBooks from '../components/LostBooks'
import Rarecrows from '../components/Rarecrows'
import ReplaceKey from '../components/ReplaceKey'
import { installedVersion, useLatestModVersion } from '../modVersion'
import { canFillBundleSlot, craftableTimes, fillable, lacksKitchen, ownedCount, type ItemsOwned } from '../owned'
import ProgressBar from '../components/ProgressBar'
import FarmCardButton from '../components/FarmCardButton'
import FarmPhoto from '../components/FarmPhoto'
import SendToPc from '../components/SendToPc'
import SkillsPanel from '../components/SkillsPanel'
import ToolsPanel, { Upgrading } from '../components/ToolsPanel'
import ShareButton from '../components/ShareButton'
import { SEASONS, formatAgo, formatGameDate, formatGold, percent } from '../format'
import { defaultSettings, forecast } from '../crops'
import { WEATHER_LABELS, catchableNow, closedAreas, conditionsOf, formatGameTime, upcomingBirthdays } from '../today'
import { isMobile } from '../device'
import { heartTotals, isMaxed } from '../friendship'
import { craftingImage, itemImage, powerImage } from '../itemImages'
import { getNewFarm } from '../newFarm'
import { rememberFarm } from '../recentFarms'
import { SECTIONS, SECTION_GROUPS, type Section } from '../sections'
import { PrivateNotice, PrivateToggle } from '../components/PrivateSection'
import { useOwnerToken } from '../owners'
import { useGoals } from '../useGoals'
import { useLiveFarm } from '../useLiveFarm'

const SIDEBAR_KEY = 'valleylog.sidebarCollapsed'

const FISH_TAGS: Record<string, string> = { CRAB_POT: '통발', LEGENDARY: '전설' }
const FLASH_MS = 4000
/** 농장 그림에 보여 주는 항목, 이 순서대로. */
const CARD_SECTIONS: Section[] = ['fish', 'cooking', 'crafting', 'shipping', 'museum', 'bundles', 'friends', 'monsters']

/** 두 진행 상태 사이에 새로 완료된 id. 실시간 갱신 때 잠깐 강조한다. */
function newlyDone(previous: SaveProgress | null, next: SaveProgress, farmerIndex: number): Set<string> {
  if (!previous) return new Set()
  const ids = (p: SaveProgress) => [
    ...p.museum.completedIds,
    ...(p.farmers[farmerIndex]?.fish.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.cooking.cooked.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.crafting?.crafted.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.shipping?.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.friendships.filter(isMaxed).map((f) => f.villagerId) ?? []),
  ]
  const before = new Set(ids(previous))
  return new Set(ids(next).filter((id) => !before.has(id)))
}

export default function FarmPage() {
  const { farmId = '', section = 'overview', itemId } = useParams()
  const current = (SECTIONS.some((s) => s.id === section) ? section : 'overview') as Section
  // 실시간 연결, 선택, 강조가 새로 시작되도록 농장마다 다시 마운트한다.
  return <FarmDashboard key={farmId} farmId={farmId} section={current} itemId={itemId} />
}

const DETAIL_SECTIONS: Section[] = ['fish', 'cooking', 'museum', 'friends', 'shipping', 'crafting', 'bundles']

function FarmDashboard({ farmId, section, itemId }: { farmId: string; section: Section; itemId?: string }) {
  const { pathname } = useLocation()
  const { farm, status, error } = useLiveFarm(farmId)
  const goals = useGoals(farmId, farm?.lastReceivedAt)
  const owner = useOwnerToken(farmId)
  const privateSections = farm?.privateSections ?? []
  // 주인이 비공개로 돌린 탭을 다른 사람이 열었다. 서버도 이 탭의 데이터를 보내지 않는다.
  const locked = owner == null && privateSections.includes(section)
  useAppManifestStart(pathname)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [farmerIndex, setFarmerIndex] = useState(0)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [now, setNow] = useState(() => Date.now())
  const previous = useRef<SaveProgress | null>(null)
  const latestMod = useLatestModVersion()
  const [menuOpen, setMenuOpen] = useState(false)
  // 넓은 화면: 사이드바를 아이콘만 남기고 접을 수 있다. 이 브라우저에 기억한다.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')
  const toggleCollapsed = () => setCollapsed((c) => {
    localStorage.setItem(SIDEBAR_KEY, c ? '0' : '1')
    return !c
  })

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  // 휴대폰 메뉴는 공지와 상단 바 바로 아래에서 열린다. 열려 있는 동안 그 위치를 재서 남은 화면 높이만큼만 쓴다.
  const sidebarRef = useRef<HTMLElement>(null)
  const [menuTop, setMenuTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (!menuOpen) return
    const update = () => setMenuTop(sidebarRef.current?.getBoundingClientRect().bottom ?? null)
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [menuOpen])

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => setCatalog(null))
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  const progress = farm?.progress ?? null
  const farmName = farm?.name ?? progress?.farmName ?? (progress ? '이름 없는 농장' : '새 농장')

  useEffect(() => {
    if (farm) rememberFarm({ id: farm.id, name: farmName, linked: farm.progress != null })
  }, [farm, farmName])

  useEffect(() => {
    if (!progress) return
    const changed = newlyDone(previous.current, progress, farmerIndex)
    previous.current = progress
    if (changed.size === 0) return
    setFlash(changed)
    const timer = setTimeout(() => setFlash(new Set()), FLASH_MS)
    return () => clearTimeout(timer)
  }, [progress, farmerIndex])

  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
      <TopBanners />
      <div className="center-page">
        <div className="card narrow">
          <h1 className="title-sm">농장을 찾을 수 없어요</h1>
          <p className="muted">주소의 농장 ID를 확인해 주세요. 모드를 받고 30일 동안 게임과 연결하지 않은 농장은 자동으로 지워져요.</p>
          <Link to="/" className="btn">처음으로</Link>
        </div>
      </div>
      </>
    )
  }

  const farmer = progress?.farmers[Math.min(farmerIndex, progress.farmers.length - 1)]
  const counts: Partial<Record<Section, [number, number]>> = progress && farmer
    ? {
        fish: [farmer.fish.completed, farmer.fish.total],
        cooking: [farmer.cooking.cooked.completed, farmer.cooking.cooked.total],
        museum: [progress.museum.completed, progress.museum.total],
        friends: heartTotals(farmer.friendships),
        ...(farmer.crafting ? { crafting: [farmer.crafting.crafted.completed, farmer.crafting.crafted.total] as [number, number] } : {}),
        ...(farmer.shipping ? { shipping: [farmer.shipping.completed, farmer.shipping.total] as [number, number] } : {}),
        ...(farmer.monsterGoals ? { monsters: [farmer.monsterGoals.filter((g) => g.complete).length, farmer.monsterGoals.length] as [number, number] } : {}),
        ...(knowsAchievements(farmer) ? { achievements: [farmer.achievements.filter((a) => a.achieved).length, farmer.achievements.length] as [number, number] } : {}),
        ...(farmer.powers ? { powers: [farmer.powers.completed, farmer.powers.total] as [number, number] } : {}),
        ...(farmer.secretNotes ? { notes: [readNotes(farmer.secretNotes), TOTAL_NOTES] as [number, number] } : {}),
        ...(progress.communityCenter ? { bundles: [progress.communityCenter.completed, progress.communityCenter.total] as [number, number] } : {}),
        ...(catalog && progress.buildings ? { buildings: reachedCount(catalog, progress) } : {}),
        ...(progress.goldenWalnuts ? { walnuts: [Math.min(progress.goldenWalnuts.found, TOTAL_WALNUTS), TOTAL_WALNUTS] as [number, number] } : {}),
      }
    : {}
  const farmerGoals = farmer && goals.all?.filter((g) => g.farmerId === farmer.uniqueId)
  if (farmerGoals?.length) counts.goals = [farmerGoals.filter((g) => g.doneAt).length, farmerGoals.length]
  const modCount = farm?.mods?.length
  const installedMod = installedVersion(farm?.mods)
  const base = `/farms/${farmId}`
  const newFarm = getNewFarm(farmId)
  // 세이브를 가져오면 모드를 설치하기 전에도 진행도가 보이므로, 새 농장은 모드가 연결될 때까지 안내를 계속 보여 준다.
  const waiting = farm != null && (!progress || (newFarm != null && !farm.smapiVersion && section === 'overview'))

  return (
    <div className={`layout${collapsed ? ' collapsed' : ''}`}>
      <TopBanners />
      <aside ref={sidebarRef} className={`sidebar${menuOpen ? ' menu-open' : ''}`}
        style={menuTop != null ? { '--menu-top': `${menuTop}px` } as CSSProperties : undefined}>
        <div className="sidebar-top">
          <Brand farmId={farmId} onClick={() => setMenuOpen(false)} />
          <button type="button" className="collapse-toggle" onClick={toggleCollapsed}
            aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'} title={collapsed ? '사이드바 펼치기' : '사이드바 접기'}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
          {/* 휴대폰: 사이드바 대신 지금 섹션과 메뉴 버튼. */}
          <span className="mobile-section">{SECTIONS.find((s) => s.id === section)?.label}{SECTIONS.find((s) => s.id === section)?.beta && <span className="beta-tag">beta</span>}</span>
          <button type="button" className="btn icon menu-toggle" aria-expanded={menuOpen} aria-controls="side-menu"
            aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        <div id="side-menu" className="side-menu">
          <nav className="side-nav" aria-label="섹션">
            {SECTION_GROUPS.map(({ title, sections }) => (
              <div key={title ?? ''} className="nav-group" role={title ? 'group' : undefined} aria-label={title}>
                {title && <span className="nav-title" aria-hidden>{title}</span>}
                {sections.map(({ id, label, icon: Icon, path, beta }) => (
                  <NavLink key={id} to={base + path} end={id === 'overview'} onClick={() => setMenuOpen(false)}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
                    <Icon size={16} />
                    <span>{label}</span>
                    {beta && <span className="beta-tag" title="실제 게임에서 아직 확인하지 않은 기능이에요">beta</span>}
                    {privateSections.includes(id) && <Lock size={12} className="nav-lock" aria-label="비공개" />}
                    {counts[id] && <span className="nav-count">{counts[id][0]}/{counts[id][1]}</span>}
                    {id === 'quests' && farmer?.quests && <span className="nav-count">{farmer.quests.length}</span>}
                    {id === 'mods' && modCount != null && <span className="nav-count">{modCount}</span>}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="side-footer">
            <Link to="/notices" state={{ from: pathname }} className="nav-item side-notices" title={collapsed ? '공지' : undefined}>
              <Megaphone size={16} /><span>공지</span>
            </Link>
            {/* 게임이 연결되기 전에는 모드 설치로 착각하기 쉽다. */}
            {progress && !isInstalledApp() && (
              <Link to="/app" state={{ from: pathname }} className="nav-item side-notices" title={collapsed ? '앱으로 설치' : undefined}>
                <Smartphone size={16} /><span>앱으로 설치</span>
              </Link>
            )}
            <Link to="/feedback" state={{ from: pathname }} className="nav-item side-feedback" title={collapsed ? '피드백 보내기' : undefined}>
              <MessageSquare size={16} /><span>피드백 보내기</span>
            </Link>
            <LiveBadge status={status} />
            <span className="muted small">동기화 {formatAgo(farm?.lastReceivedAt ?? null, now)}</span>
          </div>
        </div>
      </aside>
      {menuOpen && <div className="menu-backdrop" aria-hidden onClick={() => setMenuOpen(false)} />}

      <div className="main">
        <header className="page-header">
          <div>
            {farm ? <FarmName farmId={farmId} name={farmName} gameName={progress?.farmName} /> : <h1 className="title">불러오는 중…</h1>}
            {progress && (
              <p className="subtitle">
                {formatGameDate(progress.date)}
                {progress.gameVersion && <> · v{progress.gameVersion}</>}
                {farm?.smapiVersion && <> · SMAPI {farm.smapiVersion}</>}
              </p>
            )}
          </div>
          <div className="header-actions">
            {/* 링크가 개요로 이어지므로 개요에서만 보여 준다. */}
            {farm && section === 'overview' && <ShareButton farmId={farm.id} farmName={farmName} />}
            {progress && farmer && section === 'overview' && (
              <FarmCardButton photoUrl={farm?.photo ? farmPhotoUrl(farmId, farm.photo) : null} data={{
                farmName,
                farmerName: progress.farmers.length > 1 ? farmer.name : null,
                date: progress.date,
                money: farmer.money,
                totalMoneyEarned: farmer.totalMoneyEarned,
                collections: CARD_SECTIONS.flatMap((id) => {
                  const numbers = counts[id]
                  return numbers ? [{ label: SECTIONS.find((s) => s.id === id)!.label, done: numbers[0], total: numbers[1] }] : []
                }),
              }} />
            )}
            {progress && progress.farmers.length > 1 && (
              <label className="select">
                <span className="sr-only">농부 선택</span>
                <select value={farmerIndex} onChange={(e) => setFarmerIndex(Number(e.target.value))}>
                  {progress.farmers.map((f, i) => (
                    <option key={`${f.name}-${i}`} value={i}>{f.name}{f.host ? ' (호스트)' : ''}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </header>

        {waiting && (
          <div className="stack waiting">
            <WaitingForData />
            {isMobile() && (
              <section className="card stack">
                <div>
                  <h2 className="title-sm">모드는 PC에 설치해야 해요</h2>
                  <p className="muted small">휴대폰에 받은 ZIP은 PC로 옮겨서 압축을 푸세요. 옮기기 어렵다면 PC에서 이 사이트를 열고 새로 받으세요. 이때는 새 농장이 만들어져요.</p>
                </div>
                <SendToPc />
              </section>
            )}
            {newFarm && <NewFarmSetup farm={newFarm} />}
            <details className="details card">
              <summary>연결이 안 되나요?</summary>
              <div className="stack details-body install">
                <InstallProblems />
                <SendLog from={pathname} />
              </div>
            </details>
          </div>
        )}
        {section !== 'mods' && <ModUpdate latest={latestMod} installed={installedMod} />}
        {owner && farm && progress && <PrivateToggle farmId={farmId} section={section} privateSections={privateSections} ownerToken={owner} />}
        {locked && progress && <PrivateNotice />}

        {progress && farmer && (
          <>
            {section === 'overview' && <Overview farmId={farmId} base={base} catalog={catalog} progress={progress} farmer={farmer}
              photo={farm && <FarmPhoto farmId={farmId} photo={farm.photo} off={farm.photoOff} />} />}
            {section !== 'overview' && section !== 'mods' && !catalog && <p className="empty">도감 데이터를 불러오는 중…</p>}
            {itemId && catalog && DETAIL_SECTIONS.includes(section) ? (
              <ItemDetail farmId={farmId} section={section as DetailSection} itemId={itemId} catalog={catalog} progress={progress}
                farmer={farmer} goals={goals} backTo={`${base}/${section}`} />
            ) : (
              <>
                {section === 'growth' && catalog && (
                  <GrowthSection farmId={farmId} version={farm?.lastReceivedAt} progress={progress} farmer={farmer} />
                )}
                {section === 'fish' && catalog && <FishSection base={base} catalog={catalog} farmer={farmer} progress={progress} flash={flash} />}
                {section === 'cooking' && catalog && <CookingSection base={base} catalog={catalog} farmer={farmer} owned={progress.itemsOwned} flash={flash} noKitchen={lacksKitchen(progress, farmer)} />}
                {section === 'museum' && catalog && <MuseumSection base={base} catalog={catalog} progress={progress} flash={flash} />}
                {section === 'friends' && catalog && <FriendsSection base={base} catalog={catalog} farmer={farmer} flash={flash} />}
                {section === 'bundles' && catalog && <BundlesPage base={base} catalog={catalog} progress={progress} />}
                {section === 'crafting' && catalog && <CraftingSection base={base} catalog={catalog} farmer={farmer} owned={progress.itemsOwned} flash={flash} />}
                {section === 'shipping' && catalog && <ShippingSection base={base} catalog={catalog} farmer={farmer} owned={progress.itemsOwned} flash={flash} />}
                {section === 'monsters' && catalog && <MonstersSection catalog={catalog} farmer={farmer} />}
                {section === 'achievements' && catalog && <AchievementsSection catalog={catalog} farmer={farmer} />}
                {section === 'powers' && catalog && <PowersSection catalog={catalog} farmer={farmer} rarecrows={progress.rarecrows} />}
                {section === 'calendar' && catalog && <CalendarSection base={base} catalog={catalog} progress={progress} />}
                {section === 'notes' && catalog && <SecretNotesSection base={base} catalog={catalog} seen={farmer.secretNotes} />}
                {section === 'goals' && catalog && !locked && <GoalsSection base={base} goals={goals} catalog={catalog} progress={progress} farmer={farmer} />}
                {section === 'quests' && catalog && <QuestsSection quests={farmer.quests} />}
                {section === 'compare' && catalog && <CompareSection farmId={farmId} base={base} name={farmName} catalog={catalog} progress={progress} farmer={farmer} />}
                {section === 'guides' && <GuideBoard base={`${base}/guides`} guideId={itemId} />}
                {section === 'storage' && !locked && (progress.itemsOwned ? <StorageSection owned={progress.itemsOwned} names={progress.itemNames} storages={progress.storages} /> : <NeedsModUpdate icon={Archive} title="보관함" saveHelps={false} />)}
                {section === 'prices' && <PricesSection owned={progress.itemsOwned} catalog={catalog} currentSeason={progress.date?.season} />}
                {section === 'buildings' && catalog && (
                  <div className="stack-lg">
                    <ToolsPanel tools={farmer.tools} owned={progress.itemsOwned} />
                    <BuildingsSection catalog={catalog} progress={progress} />
                  </div>
                )}
                {section === 'walnuts' && <WalnutsSection walnuts={progress.goldenWalnuts} />}
                {section === 'farming' && catalog && <FarmingSection catalog={catalog} progress={progress} farmer={farmer} />}
              </>
            )}
            {section === 'mods' && (
              <div className="stack">
                <ModUpdate latest={latestMod} installed={installedMod} always />
                {!locked && <ModsSection mods={farm?.mods ?? null} />}
                {farmId && <ReplaceKey farmId={farmId} />}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

interface OverviewProps {
  farmId: string
  base: string
  catalog: Catalog | null
  progress: SaveProgress
  farmer: FarmerProgress
  photo: ReactNode
}

function Overview({ farmId, base, catalog, progress, farmer, photo }: OverviewProps) {
  const [hearts, totalHearts] = heartTotals(farmer.friendships)
  const goalsDone = farmer.monsterGoals?.filter((g) => g.complete).length ?? 0
  const hasCrops = catalog != null && progress.crops != null && progress.crops.length > 0
  return (
    <div className="stack-lg">
      {catalog && <MissionLine base={base} catalog={catalog} progress={progress} farmer={farmer} />}
      <div className="stat-grid">
        <Stat icon={Coins} label="보유 골드" value={formatGold(farmer.money)} />
        <Stat icon={TrendingUp} label="총 수익" value={formatGold(farmer.totalMoneyEarned)} />
        {/* 심은 작물이 없으면 작물 카드가 없어서 여기에 둔다. */}
        {!hasCrops && photo}
      </div>
      {catalog && <TodayPanel base={base} catalog={catalog} progress={progress} farmer={farmer} />}
      {farmer.tools?.upgrading && <Link to={`${base}/buildings`} className="card today-card"><Upgrading upgrading={farmer.tools.upgrading} /></Link>}
      {hasCrops && <CropsSummary base={base} catalog={catalog} progress={progress} farmer={farmer} photo={photo} />}
      <SkillsPanel skills={farmer.skills} masteryExperience={farmer.masteryExperience} powers={farmer.powers?.completedIds} />
      <div className="card-grid">
        <CollectionCard to={`${base}/fish`} icon={Fish} title="물고기" description="낚시·통발로 잡은 물고기"
          done={farmer.fish.completed} total={farmer.fish.total} />
        <CollectionCard to={`${base}/cooking`} icon={CookingPot} title="요리" description="한 번 이상 만들어 본 요리"
          done={farmer.cooking.cooked.completed} total={farmer.cooking.cooked.total} />
        {farmer.crafting && (
          <CollectionCard to={`${base}/crafting`} icon={Hammer} title="제작" description="한 번 이상 만들어 본 제작품"
            done={farmer.crafting.crafted.completed} total={farmer.crafting.crafted.total} />
        )}
        {farmer.shipping && (
          <CollectionCard to={`${base}/shipping`} icon={Truck} title="출하" description="출하 상자로 팔아 본 품목"
            done={farmer.shipping.completed} total={farmer.shipping.total} />
        )}
        <CollectionCard to={`${base}/museum`} icon={Landmark} title="박물관" description="유물·광물 기증 (농장 공용)"
          done={progress.museum.completed} total={progress.museum.total} />
        {progress.communityCenter && (
          <CollectionCard to={`${base}/bundles`} icon={Package} title="마을회관" description="꾸러미 완료 (농장 공용)"
            done={progress.communityCenter.completed} total={progress.communityCenter.total} />
        )}
        {progress.goldenWalnuts && progress.goldenWalnuts.found > 0 && (
          <CollectionCard to={`${base}/walnuts`} icon={Nut} title="황금 호두" description="진저섬에서 찾은 호두 (농장 공용)"
            done={Math.min(progress.goldenWalnuts.found, TOTAL_WALNUTS)} total={TOTAL_WALNUTS} />
        )}
        <CollectionCard to={`${base}/friends`} icon={Heart} title="호감도" description="주민들에게 받은 하트"
          done={hearts} total={totalHearts} />
        {farmer.monsterGoals && (
          <CollectionCard to={`${base}/monsters`} icon={Swords} title="몬스터 처치 목표" description="모험가 길드 목표 달성"
            done={goalsDone} total={farmer.monsterGoals.length} />
        )}
        {knowsAchievements(farmer) && (
          <CollectionCard to={`${base}/achievements`} icon={Trophy} title="업적" description="게임에서 달성한 업적"
            done={farmer.achievements.filter((a) => a.achieved).length} total={farmer.achievements.length} />
        )}
        {farmer.powers && (
          <CollectionCard to={`${base}/powers`} icon={Sparkles} title="특별 아이템·능력" description="얻은 특별 아이템, 책, 마스터리"
            done={farmer.powers.completed} total={farmer.powers.total} />
        )}
        {farmer.secretNotes && farmer.secretNotes.length > 0 && (
          <CollectionCard to={`${base}/notes`} icon={StickyNote} title="비밀 쪽지" description="읽은 비밀 쪽지와 일지 조각"
            done={readNotes(farmer.secretNotes)} total={TOTAL_NOTES} />
        )}
      </div>
      <Guestbook farmId={farmId} date={progress.date} />
    </div>
  )
}

/** 오늘 할 일: 지금 잡히는 물고기와 다가오는 생일. */
function TodayPanel({ base, catalog, progress, farmer }: { base: string; catalog: Catalog; progress: SaveProgress; farmer: FarmerProgress }) {
  const conditions = conditionsOf(progress)
  const caught = new Set(farmer.fish.completedIds)
  const biting = catalog.fish.filter((f) => f.type !== 'LEGENDARY_FAMILY' && !caught.has(f.id)
    && catchableNow(catalog.details.fish[f.id], conditions)).length
  const birthdays = upcomingBirthdays(catalog, progress.date)
  const ready = progress.itemsOwned ? fillable(catalog, progress, farmer, progress.itemsOwned) : null
  // 채울 것이 있는 항목만.
  const readyRows = ready
    ? [
        { label: '박물관 기증', path: '/museum?owned=1&status=missing', count: ready.museum.length, unit: '개' },
        { label: '출하', path: '/shipping?owned=1&status=missing', count: ready.shipping.length, unit: '개' },
        { label: '마을회관 꾸러미', path: '/bundles?owned=1', count: ready.bundleSlots, unit: '칸' },
      ].filter((row) => row.count > 0)
    : []
  return (
    <div className={`today-grid${ready ? ' three' : ''}`}>
      <Link to={`${base}/fish?now=1&status=missing`} className="card today-card">
        <span className="stat-label"><Clock size={14} /> 지금 잡을 수 있는 새 물고기</span>
        <span className="stat-value">{biting}마리</span>
        <span className="muted small">
          {SEASONS[conditions.season] ?? conditions.season}
          {conditions.weather && <> · {WEATHER_LABELS[conditions.weather]}</>}
          {conditions.time != null ? <> · {formatGameTime(conditions.time)}</> : <> · 시간 무관</>}
        </span>
      </Link>
      {ready && (
        <div className="card today-card">
          <span className="stat-label"><Backpack size={14} /> 가지고 있는 걸로 채울 수 있어요</span>
          {readyRows.length === 0 ? (
            <span className="muted small">지금은 채울 게 없어요.</span>
          ) : (
            <ul className="ready-list">
              {readyRows.map((row) => (
                <li key={row.label}><Link to={base + row.path}>{row.label} <strong>{row.count}{row.unit}</strong></Link></li>
              ))}
            </ul>
          )}
          <span className="muted small">소지품과 상자 기준</span>
        </div>
      )}
      <div className="card today-card">
        <span className="stat-label"><Cake size={14} /> 다가오는 생일 (7일 이내)</span>
        {birthdays.length === 0 ? (
          <span className="muted small">이번 주에는 생일인 주민이 없어요.</span>
        ) : (
          <ul className="birthday-list">
            {birthdays.map((b) => {
              const loves = catalog.details.villagers[b.villagerId]?.loves ?? []
              return (
                <li key={b.villagerId}>
                  <Link to={`${base}/friends/${b.villagerId}`} className="birthday">
                    <span className={`birthday-when${b.inDays === 0 ? ' today' : ''}`}>{b.inDays === 0 ? '오늘' : `D-${b.inDays}`}</span>
                    <span className="birthday-name">{b.name}</span>
                    <span className="muted small birthday-gift">{SEASONS[b.season]} {b.day}일{loves.length > 0 && <> · {loves.slice(0, 2).join(', ')}</>}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

/** 로빈이 짓는 모든 건물 종류 중, 한 번이라도 지은 종류. */
function reachedCount(catalog: Catalog, progress: SaveProgress): [number, number] {
  const statuses = progress.buildings ? buildingStatuses(catalog, progress.buildings) : []
  return [statuses.filter((s) => s.reached).length, statuses.length]
}

/** 다음 수확과, 심은 작물이 이번 계절에 벌어 줄 돈. */
function CropsSummary({ base, catalog, progress, farmer, photo }: { base: string; catalog: Catalog; progress: SaveProgress; farmer: FarmerProgress; photo: ReactNode }) {
  const settings = defaultSettings(progress, farmer)
  const rows = (progress.crops ?? []).map((c) => forecast(c, catalog, progress, settings))
  const growing = rows.filter((r) => r.planted.daysToHarvest != null)
  const soonest = Math.min(...growing.map((r) => r.planted.daysToHarvest as number))
  const next = growing.filter((r) => r.planted.daysToHarvest === soonest)
  const nextTiles = next.reduce((sum, r) => sum + r.planted.tiles, 0)
  const nextNames = [...new Set(next.map((r) => r.name))]
  const total = rows.reduce((sum, r) => sum + r.revenue, 0)
  const warnings = rows.filter((r) => r.tooLate || r.thirsty || r.planted.dead).reduce((sum, r) => sum + r.planted.tiles, 0)
  return (
    <div className="stat-grid">
      <Link to={`${base}/farming`} className="card stat today-card">
        <span className="stat-label"><Sprout size={14} /> 다음 수확</span>
        <span className="stat-value">{growing.length === 0 ? '없음' : soonest === 0 ? '오늘' : `D-${soonest}`}</span>
        {growing.length > 0 && (
          <span className="muted small">{nextNames.slice(0, 3).join(', ')}{nextNames.length > 3 && ' 외'} · {nextTiles.toLocaleString('ko-KR')}칸</span>
        )}
      </Link>
      <Link to={`${base}/farming`} className="card stat today-card">
        <span className="stat-label"><Wheat size={14} /> 이번 계절 예상 수익</span>
        <span className="stat-value">{formatGold(Math.round(total))}</span>
        <span className="muted small">
          심어진 작물 그대로 팔 때{warnings > 0 && <> · <span className="warn-text">확인할 칸 {warnings.toLocaleString('ko-KR')}개</span></>}
        </span>
      </Link>
      {photo}
    </div>
  )
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="card stat">
      <span className="stat-label"><Icon size={14} /> {label}</span>
      <span className="stat-value">{value}</span>
    </div>
  )
}

interface CollectionCardProps {
  to: string
  icon: LucideIcon
  title: string
  description: string
  done: number
  total: number
}

function CollectionCard({ to, icon: Icon, title, description, done, total }: CollectionCardProps) {
  return (
    <Link to={to} className="card collection-card">
      <div className="collection-head">
        <span className="icon-box"><Icon size={18} /></span>
        <ArrowRight size={16} className="muted arrow" />
      </div>
      <div>
        <h2 className="title-sm">{title}</h2>
        <p className="muted small">{description}</p>
      </div>
      <div className="collection-numbers">
        <span className="big">{done}<span className="muted"> / {total}</span></span>
        <span className="muted">{percent(done, total)}%</span>
      </div>
      <ProgressBar done={done} total={total} />
    </Link>
  )
}

function SectionHeader({ title, done, total, unit = '완료', children }: { title: string; done: number; total: number; unit?: string; children: ReactNode }) {
  return (
    <div className="section-head">
      <div className="section-title">
        <h2 className="title-sm">{title}</h2>
        <span className="muted small">{done} / {total} {unit} · {percent(done, total)}%</span>
      </div>
      <ProgressBar done={done} total={total} />
      {children}
    </div>
  )
}

/** 검색어와 상태 필터. 상세 페이지를 열었다 돌아와도 남도록 URL에 둔다. */
function useFilter() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const statusParam = params.get('status') as StatusFilter | null
  const status = statusParam && STATUS_FILTERS.includes(statusParam) ? statusParam : 'all'
  const update = (key: string, value: string, fallback: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value === fallback) next.delete(key)
      else next.set(key, value)
      return next
    }, { replace: true })
  return {
    query,
    setQuery: (q: string) => update('q', q, ''),
    status,
    setStatus: (s: StatusFilter) => update('status', s, 'all'),
  }
}

/** 검색어처럼 URL에 두는 켜고 끄는 필터(예: ?owned=1). */
function useToggleParam(name: string): [boolean, () => void] {
  const [params, setParams] = useSearchParams()
  const on = params.get(name) === '1'
  const toggle = () => setParams((current) => {
    const next = new URLSearchParams(current)
    if (on) next.delete(name)
    else next.set(name, '1')
    return next
  }, { replace: true })
  return [on, toggle]
}

/** 소지품과 상자의 아이템으로 채울 수 있는 도감의 "가지고 있는 것만" 필터. */
function OwnedToggle({ on, onToggle, count }: { on: boolean; onToggle: () => void; count: number }) {
  return (
    <div className="now-filter">
      <button type="button" className={`chip-toggle${on ? ' active' : ''}`} aria-pressed={on} onClick={onToggle}>
        <Backpack size={14} /> 가지고 있는 것만
      </button>
      <span className="muted small">소지품·상자에 있는데 아직 안 채운 것 {count}개</span>
    </div>
  )
}

/** 소지품과 상자에 재료가 있는 레시피를 세는 "만들 수 있는 것만" 필터. */
function CraftableToggle({ icon: Icon, label, on, onToggle, craftable, made }: {
  icon: LucideIcon
  label: string
  on: boolean
  onToggle: () => void
  craftable: Set<string>
  made: Set<string>
}) {
  return (
    <div className="now-filter">
      <button type="button" className={`chip-toggle${on ? ' active' : ''}`} aria-pressed={on} onClick={onToggle}>
        <Icon size={14} /> {label}
      </button>
      <span className="muted small">
        소지품·상자 재료로 {craftable.size}개 · 그중 아직 안 만든 것 {[...craftable].filter((id) => !made.has(id)).length}개
      </span>
    </div>
  )
}

/** 카탈로그 항목을 격자 아이템으로 만든 것. 한국어 이름을 쓰고 영어 이름은 검색용으로 둔다. */
interface NamedItem extends Item {
  englishName: string
}

interface FishSectionProps {
  base: string
  catalog: Catalog
  farmer: FarmerProgress
  progress: SaveProgress
  flash: Set<string>
}

function FishSection({ base, catalog, farmer, progress, flash }: FishSectionProps) {
  const f = useFilter()
  const [nowOnly, toggleNow] = useToggleParam('now')
  const conditions = conditionsOf(progress)
  const closed = closedAreas(conditions.areas)
  const done = new Set(farmer.fish.completedIds)
  const items = useMemo<NamedItem[]>(
    () => catalog.fish.filter((x) => x.type !== 'LEGENDARY_FAMILY').map((x) => ({
      id: x.id,
      name: catalog.details.fish[x.id]?.nameKo ?? x.name,
      englishName: x.name,
      badge: FISH_TAGS[x.type],
    })),
    [catalog],
  )
  return (
    <section className="stack">
      <SectionHeader title="물고기 도감" done={farmer.fish.completed} total={farmer.fish.total}>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="물고기 검색 (한글·영어)" />
        <div className="now-filter">
          <button type="button" className={`chip-toggle${nowOnly ? ' active' : ''}`} aria-pressed={nowOnly} onClick={toggleNow}>
            <Clock size={14} /> 지금 잡을 수 있는 것만
          </button>
          <span className="muted small">
            {SEASONS[conditions.season] ?? conditions.season}
            {conditions.weather ? <> · {WEATHER_LABELS[conditions.weather]}</> : <> · 날씨 모름</>}
            {conditions.time != null ? <> · {formatGameTime(conditions.time)}</> : <> · 시간 모름 (시간 조건은 무시)</>}
            {closed.length > 0 && <> · 아직 못 가는 {closed.join('·')} 제외</>}
          </span>
        </div>
      </SectionHeader>
      <ItemGrid
        items={items.filter((i) => matches([i.name, i.englishName], done.has(i.id), f.query, f.status)
          && (!nowOnly || catchableNow(catalog.details.fish[i.id], conditions)))}
        doneIds={done}
        highlightIds={flash}
        linkTo={(id) => `${base}/fish/${id}`}
        imageOf={itemImage}
      />
      {!nowOnly && <ModFish names={progress.modFish} caught={farmer.modFishCaught} query={f.query} status={f.status} flash={flash} />}
    </section>
  )
}

/** 대확장 같은 다른 모드가 더한 물고기. 잡는 곳과 시간은 몰라서 이름과 잡았는지만 보여 준다. */
function ModFish({ names, caught, query, status, flash }: {
  names: Record<string, string> | null | undefined
  caught: string[] | null | undefined
  query: string
  status: StatusFilter
  flash: Set<string>
}) {
  if (!names || Object.keys(names).length === 0) return null
  const done = new Set(caught ?? [])
  const items = Object.entries(names)
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  return (
    <div className="stack-sm">
      <div>
        <h3 className="group-title">
          다른 모드의 물고기 <span className="muted">{items.filter((i) => done.has(i.id)).length} / {items.length}</span>
        </h3>
        <p className="muted small">설치한 다른 모드가 더한 물고기예요. 위의 도감 숫자에는 들어가지 않아요.</p>
      </div>
      <ItemGrid
        items={items.filter((i) => matches([i.name, i.id], done.has(i.id), query, status))}
        doneIds={done}
        highlightIds={flash}
        imageOf={itemImage}
      />
    </div>
  )
}

function CookingSection({ base, catalog, farmer, owned, flash, noKitchen }: CollectionSectionProps & { noKitchen: boolean }) {
  const f = useFilter()
  const [craftableOnly, toggleCraftable] = useToggleParam('craftable')
  const cooked = new Set(farmer.cooking.cooked.completedIds)
  const known = new Set(farmer.cooking.knownIds)
  const learnedOnly = farmer.cooking.knownIds.filter((id) => !cooked.has(id)).length
  // 배웠고, 모든 재료가 소지품·상자·냉장고에 있다.
  const craftable = new Set(catalog.cooking.map((r) => r.id)
    .filter((id) => known.has(id) && (craftableTimes(catalog, owned, catalog.details.cooking[id]?.ingredients) ?? 0) > 0))
  const items = useMemo<NamedItem[]>(
    () => catalog.cooking.map((r) => ({ id: r.id, name: catalog.details.cooking[r.id]?.nameKo ?? r.name, englishName: r.name })),
    [catalog],
  )
  return (
    <section className="stack">
      <SectionHeader title="요리 도감" done={farmer.cooking.cooked.completed} total={farmer.cooking.cooked.total}>
        <p className="muted small">
          레시피만 알고 아직 만들지 않은 요리 {learnedOnly}개 · 모르는 레시피 {catalog.cooking.length - known.size}개
        </p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="요리 검색 (한글·영어)" />
        {owned && (
          <CraftableToggle icon={CookingPot} label={noKitchen ? '재료 있는 것만' : '요리 가능한 것만'}
            on={craftableOnly} onToggle={toggleCraftable} craftable={craftable} made={cooked} />
        )}
        {owned && noKitchen && <p className="muted small">아직 부엌이 없어요. 집을 업그레이드하거나 야외 요리 키트를 써야 요리할 수 있어요.</p>}
      </SectionHeader>
      <ItemGrid
        items={items.filter((i) => matches([i.name, i.englishName], cooked.has(i.id), f.query, f.status)
          && (!craftableOnly || !owned || craftable.has(i.id)))}
        doneIds={cooked}
        highlightIds={flash}
        partial={{ ids: known, label: '레시피 보유' }}
        ready={{ ids: craftable, label: noKitchen ? '재료 있음' : '요리 가능' }}
        linkTo={(id) => `${base}/cooking/${id}`}
        imageOf={itemImage}
      />
    </section>
  )
}

function MuseumSection({ base, catalog, progress, flash }: { base: string; catalog: Catalog; progress: SaveProgress; flash: Set<string> }) {
  const f = useFilter()
  const [ownedOnly, toggleOwned] = useToggleParam('owned')
  const done = new Set(progress.museum.completedIds)
  const owned = progress.itemsOwned
  // 가지고 있지만 아직 기증하지 않은 것. "보유 중" 태그를 붙인다.
  const held = new Set(owned ? catalog.museum.map((m) => m.id).filter((id) => !done.has(id) && ownedCount(owned, id) > 0) : [])
  const groups = useMemo(() => {
    const named = (kind: 'ARTIFACT' | 'MINERAL'): NamedItem[] => catalog.museum
      .filter((m) => m.kind === kind)
      .map((m) => ({ id: m.id, name: catalog.details.museum[m.id]?.nameKo ?? m.name, englishName: m.name }))
    return [
      { title: '유물', items: named('ARTIFACT') },
      { title: '광물', items: named('MINERAL') },
    ]
  }, [catalog])
  return (
    <section className="stack">
      <SectionHeader title="박물관 기증" done={progress.museum.completed} total={progress.museum.total}>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="유물·광물 검색 (한글·영어)" />
        {owned && <OwnedToggle on={ownedOnly} onToggle={toggleOwned} count={held.size} />}
      </SectionHeader>
      {groups.map((g) => (
        <div key={g.title} className="stack-sm">
          <h3 className="group-title">
            {g.title} <span className="muted">{g.items.filter((i) => done.has(i.id)).length} / {g.items.length}</span>
          </h3>
          <ItemGrid
            items={g.items.filter((i) => matches([i.name, i.englishName], done.has(i.id), f.query, f.status)
              && (!ownedOnly || held.has(i.id)))}
            doneIds={done}
            highlightIds={flash}
            partial={{ ids: held, label: '보유 중' }}
            linkTo={(id) => `${base}/museum/${id}`}
            imageOf={itemImage}
          />
        </div>
      ))}
      {!f.query && !ownedOnly && <LostBooks found={progress.lostBooksFound} />}
    </section>
  )
}

type FriendSort = 'hearts' | 'name'

const FRIEND_SORTS: { value: FriendSort; label: string }[] = [
  { value: 'hearts', label: '호감도순' },
  { value: 'name', label: '이름순' },
]

function FriendsSection({ base, catalog, farmer, flash }: { base: string; catalog: Catalog; farmer: FarmerProgress; flash: Set<string> }) {
  const f = useFilter()
  const [params, setParams] = useSearchParams()
  const sort: FriendSort = params.get('sort') === 'name' ? 'name' : 'hearts'
  // 주민 페이지에 다녀와도 남도록 검색어처럼 URL에 둔다.
  const setSort = (value: FriendSort) => setParams((current) => {
    const next = new URLSearchParams(current)
    if (value === 'hearts') next.delete('sort')
    else next.set('sort', value)
    return next
  }, { replace: true })
  const marriageable = new Set(catalog.villagers.filter((v) => v.marriageable).map((v) => v.id))
  const [hearts, totalHearts] = heartTotals(farmer.friendships)
  const maxed = farmer.friendships.filter(isMaxed).length
  const nameOf = (x: { villagerId: string; name: string }) => catalog.details.villagers[x.villagerId]?.nameKo ?? x.name
  const byName = (a: Friendship, b: Friendship) => nameOf(a).localeCompare(nameOf(b), 'ko')
  const shown = farmer.friendships
    .filter((x) => matches([nameOf(x), x.name], isMaxed(x), f.query, f.status))
    .sort((a, b) => (sort === 'hearts' ? b.points - a.points : 0) || byName(a, b))
  const modFriends = farmer.modFriendships ?? []
  const modShown = modFriends
    .filter((x) => matches([x.name, x.villagerId], isMaxed(x), f.query, f.status))
    .sort((a, b) => (sort === 'hearts' ? b.points - a.points : 0) || a.name.localeCompare(b.name, 'ko'))
  return (
    <section className="stack">
      <SectionHeader title="주민 호감도" done={hearts} total={totalHearts} unit="하트">
        <p className="muted small">최고 하트에 도달한 주민 {maxed} / {farmer.friendships.length}명</p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="주민 검색 (한글·영어)" />
        <div className="now-filter">
          <div className="segmented" role="radiogroup" aria-label="정렬">
            {FRIEND_SORTS.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={sort === o.value}
                className={sort === o.value ? 'active' : ''} onClick={() => setSort(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </SectionHeader>
      <FriendshipList
        friendships={shown}
        marriageable={marriageable}
        highlightIds={flash}
        nameOf={nameOf}
        linkTo={(id) => `${base}/friends/${id}`}
      />
      {modFriends.length > 0 && (
        <div className="stack-sm">
          <div>
            <h3 className="group-title">
              다른 모드의 주민 <span className="muted">{modFriends.filter(isMaxed).length} / {modFriends.length}</span>
            </h3>
            <p className="muted small">설치한 다른 모드가 더한 주민이에요. 위의 하트 숫자에는 들어가지 않아요.</p>
          </div>
          <FriendshipList
            friendships={modShown}
            // 연애할 수 있는 주민만 하트 한도가 8이다.
            marriageable={new Set(modFriends.filter((x) => x.maxHearts === 8).map((x) => x.villagerId))}
            highlightIds={flash}
            nameOf={(x) => x.name}
          />
        </div>
      )}
    </section>
  )
}

/** 농장의 모드 버전이 아직 보내지 않는 데이터 자리에 보여 준다. */
/** {@code saveHelps}: 세이브 파일에서도 읽는 정보다. */
function NeedsModUpdate({ icon: Icon, title, saveHelps = true }: { icon: LucideIcon; title: string; saveHelps?: boolean }) {
  return (
    <div className="card empty-state">
      <span className="icon-box"><Icon size={20} /></span>
      <h2 className="title-sm">{title} 정보가 없어요</h2>
      <p className="muted">
        Valley Log 모드를 최신 버전으로 업데이트하면 표시돼요.{saveHelps && ' 세이브 파일을 다시 올려도 돼요.'}
      </p>
      <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
      <KeepFolder />
    </div>
  )
}

function CraftingSection({ base, catalog, farmer, owned, flash }: CollectionSectionProps) {
  const f = useFilter()
  const [craftableOnly, toggleCraftable] = useToggleParam('craftable')
  const items = useMemo<NamedItem[]>(
    () => catalog.crafting.map((r) => ({ id: r.id, name: catalog.details.crafting[r.id]?.nameKo ?? r.name, englishName: r.name })),
    [catalog],
  )
  if (!farmer.crafting) return <NeedsModUpdate icon={Hammer} title="제작" />
  const crafted = new Set(farmer.crafting.crafted.completedIds)
  const known = new Set(farmer.crafting.knownIds)
  const learnedOnly = farmer.crafting.knownIds.filter((id) => !crafted.has(id)).length
  // 배웠고, 모든 재료가 소지품과 상자에 있다.
  const craftable = new Set(catalog.crafting.map((r) => r.id)
    .filter((id) => known.has(id) && (craftableTimes(catalog, owned, catalog.details.crafting[id]?.ingredients) ?? 0) > 0))
  return (
    <section className="stack">
      <SectionHeader title="제작 도감" done={farmer.crafting.crafted.completed} total={farmer.crafting.crafted.total}>
        <p className="muted small">
          레시피만 알고 아직 만들지 않은 제작품 {learnedOnly}개 · 모르는 레시피 {catalog.crafting.length - known.size}개
        </p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="제작품 검색 (한글·영어)" />
        {owned && <CraftableToggle icon={Hammer} label="제작 가능한 것만" on={craftableOnly} onToggle={toggleCraftable} craftable={craftable} made={crafted} />}
      </SectionHeader>
      <ItemGrid
        items={items.filter((i) => matches([i.name, i.englishName], crafted.has(i.id), f.query, f.status)
          && (!craftableOnly || !owned || craftable.has(i.id)))}
        doneIds={crafted}
        highlightIds={flash}
        partial={{ ids: known, label: '레시피 보유' }}
        ready={{ ids: craftable, label: '제작 가능' }}
        linkTo={(id) => `${base}/crafting/${encodeURIComponent(id)}`}
        imageOf={craftingImage}
      />
    </section>
  )
}

interface CollectionSectionProps {
  base: string
  catalog: Catalog
  farmer: FarmerProgress
  owned: ItemsOwned | null | undefined
  flash: Set<string>
}

function ShippingSection({ base, catalog, farmer, owned, flash }: CollectionSectionProps) {
  const f = useFilter()
  const [ownedOnly, toggleOwned] = useToggleParam('owned')
  const items = useMemo<NamedItem[]>(
    () => catalog.shipping.map((s) => ({ id: s.id, name: catalog.details.shipping[s.id]?.nameKo ?? s.name, englishName: s.name })),
    [catalog],
  )
  if (!farmer.shipping) return <NeedsModUpdate icon={Truck} title="출하" />
  const shipped = new Set(farmer.shipping.completedIds)
  const held = new Set(owned ? catalog.shipping.map((s) => s.id).filter((id) => !shipped.has(id) && ownedCount(owned, id) > 0) : [])
  return (
    <section className="stack">
      <SectionHeader title="출하 도감" done={farmer.shipping.completed} total={farmer.shipping.total}>
        <p className="muted small">물고기·요리·유물·광물은 각자의 도감에서 세요.</p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="품목 검색 (한글·영어)" />
        {owned && <OwnedToggle on={ownedOnly} onToggle={toggleOwned} count={held.size} />}
      </SectionHeader>
      <ItemGrid
        items={items.filter((i) => matches([i.name, i.englishName], shipped.has(i.id), f.query, f.status)
          && (!ownedOnly || held.has(i.id)))}
        doneIds={shipped}
        highlightIds={flash}
        partial={{ ids: held, label: '보유 중' }}
        linkTo={(id) => `${base}/shipping/${encodeURIComponent(id)}`}
        imageOf={itemImage}
      />
    </section>
  )
}

function MonstersSection({ catalog, farmer }: { catalog: Catalog; farmer: FarmerProgress }) {
  const f = useFilter()
  if (!farmer.monsterGoals) return <NeedsModUpdate icon={Swords} title="몬스터 처치" />
  const done = farmer.monsterGoals.filter((g) => g.complete).length
  const goals = farmer.monsterGoals
    .map((g) => ({ goal: g, details: catalog.details.monsters[g.id] }))
    .filter(({ goal, details }) => matches(
      [details?.nameKo, goal.id, details?.reward, ...(details?.targetsKo ?? [])], goal.complete, f.query, f.status))
  return (
    <section className="stack">
      <SectionHeader title="몬스터 처치 목표" done={done} total={farmer.monsterGoals.length}>
        <p className="muted small">목표를 채우면 모험가 길드의 길에게 보상을 받을 수 있어요.</p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="몬스터·보상 검색" />
      </SectionHeader>
      {goals.length === 0 ? (
        <p className="empty">조건에 맞는 목표가 없어요.</p>
      ) : (
        <div className="goal-grid">
          {goals.map(({ goal, details }) => (
            <div key={goal.id} className={`card goal${goal.complete ? ' done' : ''}`}>
              <div className="bundle-head">
                <span className="bundle-name">{details?.nameKo ?? goal.id}</span>
                {goal.complete
                  ? <span className="status-pill done"><Check size={12} strokeWidth={3} /> 달성</span>
                  : <span className="muted small">{goal.kills.toLocaleString('ko-KR')} / {goal.count.toLocaleString('ko-KR')}</span>}
              </div>
              <ProgressBar done={Math.min(goal.kills, goal.count)} total={goal.count} />
              {details && <p className="muted small">{details.targetsKo.join(' · ')}</p>}
              {details?.reward && <p className="muted small bundle-reward"><Gift size={13} /> 보상: {details.reward}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** 1.6.0까지의 모드는 달성한 업적을 보내지 않는다. 그때는 셀 수 있는 진행도만 안다. */
function knowsAchievements(farmer: FarmerProgress) {
  return farmer.achievements.some((a) => a.achieved != null)
}

function AchievementsSection({ catalog, farmer }: { catalog: Catalog; farmer: FarmerProgress }) {
  const f = useFilter()
  const known = knowsAchievements(farmer)
  const info = new Map(catalog.achievements.map((a) => [a.id, a]))
  const rows = farmer.achievements
    .map((a) => {
      const details = catalog.details.achievements[a.id]
      const full = a.current != null && a.target != null && a.current >= a.target
      // 게임의 기록을 모르면 조건을 채운 것을 완료로 본다.
      const done = a.achieved ?? full
      return { ...a, details, done, secret: !done && info.get(a.id)?.hidden === true, gold: info.get(a.id)?.metric === 'EARNED' }
    })
    // 숨겨진 업적은 검색으로도 무엇인지 드러나지 않게 한다.
    .filter((a) => matches(a.secret ? ['숨겨진 업적'] : [a.details?.nameKo, info.get(a.id)?.name, a.details?.descriptionKo, ...(a.details?.hats ?? [])],
      a.done, f.query, f.status))
  const intro = (
    <>
      <p className="muted small">업적을 달성하면 잉걸불 수액 숲의 모자 쥐가 새 모자를 팔아요. 게임이 숨기는 업적은 달성한 뒤에 보여 드려요.</p>
      <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="업적·모자 검색" />
    </>
  )
  return (
    <section className="stack">
      {known ? (
        <SectionHeader title="업적" unit="달성" done={farmer.achievements.filter((a) => a.achieved).length} total={farmer.achievements.length}>
          {intro}
        </SectionHeader>
      ) : (
        <div className="section-head">
          <div className="section-title"><h2 className="title-sm">업적</h2></div>
          <p className="muted small">지금은 셀 수 있는 진행도만 보여요. 어떤 업적을 달성했는지는 모드 1.7.0부터 표시돼요. 세이브 파일을 올려도 볼 수 있어요.</p>
          {intro}
        </div>
      )}
      {rows.length === 0 ? (
        <p className="empty">조건에 맞는 업적이 없어요.</p>
      ) : (
        <div className="goal-grid">
          {rows.map((a) => {
            const number = (n: number) => (a.gold ? formatGold(n) : n.toLocaleString('ko-KR'))
            const counted = !a.secret && !a.done && a.current != null && a.target != null
            return (
              <div key={a.id} className={`card goal${a.done ? ' done' : ''}`}>
                <div className="bundle-head">
                  <span className="bundle-name">{a.secret ? '숨겨진 업적' : a.details?.nameKo ?? a.id}</span>
                  {a.done && <span className="status-pill done"><Check size={12} strokeWidth={3} /> {a.achieved ? '달성' : '조건 채움'}</span>}
                </div>
                <p className="muted small">{a.secret ? '달성하면 알 수 있어요.' : a.details?.descriptionKo}</p>
                {counted && (
                  <>
                    <ProgressBar done={Math.min(a.current!, a.target!)} total={a.target!} />
                    <span className="muted small">{number(Math.min(a.current!, a.target!))} / {number(a.target!)}</span>
                  </>
                )}
                {!a.secret && a.details && a.details.hats.length > 0 && (
                  <p className="muted small bundle-reward"><Gift size={13} /> 모자: {a.details.hats.join(', ')}</p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

const POWER_GROUPS: { id: Power['group']; title: string; done: string }[] = [
  { id: 'ITEM', title: '특별 아이템·능력', done: '획득' },
  { id: 'BOOK', title: '책', done: '읽음' },
  { id: 'MASTERY', title: '마스터리', done: '배움' },
]

function PowersSection({ catalog, farmer, rarecrows }: { catalog: Catalog; farmer: FarmerProgress; rarecrows: string[] | null | undefined }) {
  const f = useFilter()
  const [hasImages, setHasImages] = useState(false)
  const unlocked = new Set(farmer.powers?.completedIds)
  const rows = catalog.powers
    .map((p) => ({ ...p, details: catalog.details.powers[p.id], done: unlocked.has(p.id) }))
    .filter((p) => matches([p.details?.nameKo, p.details?.descriptionKo, p.details?.sourceKo], p.done, f.query, f.status))
  const intro = (
    <>
      <p className="muted small">게임 메뉴의 ‘특별 아이템 & 능력’에 있는 것과 얻는 방법이에요. 책은 읽어야 능력이 생겨요.</p>
      <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="이름·효과·얻는 방법 검색" />
    </>
  )
  return (
    <section className="stack">
      {farmer.powers ? (
        <SectionHeader title="특별 아이템·능력" unit="획득" done={farmer.powers.completed} total={farmer.powers.total}>{intro}</SectionHeader>
      ) : (
        <div className="section-head">
          <div className="section-title"><h2 className="title-sm">특별 아이템·능력</h2></div>
          <p className="muted small">지금은 얻는 방법만 보여요. 무엇을 얻었는지는 모드 1.8.0부터 표시돼요. 세이브 파일을 올려도 볼 수 있어요.</p>
          {intro}
        </div>
      )}
      {rows.length === 0 && <p className="empty">조건에 맞는 특별 아이템·능력이 없어요.</p>}
      {POWER_GROUPS.map((group) => {
        const inGroup = rows.filter((p) => p.group === group.id)
        if (inGroup.length === 0) return null
        return (
          <section key={group.id} className="stack">
            <h3 className="group-title">{group.title}</h3>
            <div className="goal-grid">
              {inGroup.map((p) => (
                <div key={p.id} className={`card goal${p.done ? ' done' : ''}`}>
                  <div className="bundle-head">
                    <span className="power-name">
                      {/* 책은 아이템이기도 해서, 능력 이미지가 아직 없으면 같은 id의 아이템 이미지를 쓴다. */}
                      <ListImage src={powerImage(p.id)} fallback={p.group === 'BOOK' ? itemImage(p.id) : undefined}
                        onLoad={() => setHasImages(true)} />
                      <span className="bundle-name">{p.details?.nameKo ?? p.id}</span>
                    </span>
                    {p.done && <span className="status-pill done"><Check size={12} strokeWidth={3} /> {group.done}</span>}
                  </div>
                  <p className="small">{p.details?.descriptionKo}</p>
                  <p className="muted small">{p.details?.sourceKo}</p>
                  {p.shared && <p className="muted small">한 명이 얻으면 농장의 모두가 함께 써요.</p>}
                </div>
              ))}
            </div>
          </section>
        )
      })}
      <Rarecrows found={rarecrows} query={f.query} status={f.status} onImage={() => setHasImages(true)} />
      {hasImages && <ImageCredit />}
    </section>
  )
}

function ModsSection({ mods }: { mods: InstalledMod[] | null }) {
  const [query, setQuery] = useState('')
  if (mods == null) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Puzzle size={20} /></span>
        <h2 className="title-sm">모드 정보가 없어요</h2>
        <p className="muted">
          세이브 파일로 가져온 데이터이거나, 모드 설정에서 모드 목록 공유(ShareModList)를 끈 경우예요.
          Valley Log 모드로 연동하면 설치된 모드가 여기에 표시돼요.
        </p>
      </div>
    )
  }
  const q = query.trim().toLowerCase()
  const visible = mods.filter((m) =>
    [m.name, m.id, m.author].some((field) => field?.toLowerCase().includes(q)),
  )
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">설치된 모드</h2>
          <span className="muted small">호스트 기준 {mods.length}개 · 이름을 누르면 Nexus Mods로 이동해요</span>
        </div>
        <label className="search">
          <Search size={16} aria-hidden />
          <input type="search" value={query} placeholder="이름·ID·제작자 검색" onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {visible.length === 0 ? (
        <p className="empty">조건에 맞는 모드가 없어요.</p>
      ) : (
        <ul className="mod-list">
          {visible.map((m) => (
            <li key={m.id} className="mod">
              <div className="mod-main">
                {m.nexusId ? (
                  <a className="mod-name mod-link" href={`https://www.nexusmods.com/stardewvalley/mods/${m.nexusId}`}
                    target="_blank" rel="noopener noreferrer" title="Nexus Mods에서 보기">
                    {m.name ?? m.id} <ExternalLink size={13} aria-label="Nexus Mods에서 보기" />
                  </a>
                ) : <span className="mod-name">{m.name ?? m.id}</span>}
                <span className="mod-id">{m.id}</span>
              </div>
              <span className="muted">{m.author ?? ''}</span>
              {m.version && <span className="tag">v{m.version}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WaitingForData() {
  return (
    <div className="card empty-state">
      <span className="icon-box"><Sprout size={20} /></span>
      <h2 className="title-sm" role="status">게임 연결을 기다리는 중</h2>
      <p className="muted">이 농장의 대시보드예요. 열어 두면 게임이 연결되는 순간 진행도가 나와요.</p>
      <InstallSteps />
    </div>
  )
}

function BundlesPage({ base, catalog, progress }: { base: string; catalog: Catalog; progress: SaveProgress }) {
  const filter = useFilter()
  const [ownedOnly, toggleOwned] = useToggleParam('owned')
  const owned = progress.itemsOwned
  const slots = owned
    ? (progress.communityCenter?.rooms ?? []).flatMap((r) => r.bundles).filter((b) => !b.complete)
      .reduce((sum, b) => sum + b.items.filter((i) => canFillBundleSlot(owned, i)).length, 0)
    : 0
  return (
    <BundlesSection base={base} catalog={catalog} progress={progress.communityCenter} filter={filter}
      owned={owned} ownedOnly={ownedOnly}
      toolbar={owned && <OwnedToggle on={ownedOnly} onToggle={toggleOwned} count={slots} />} />
  )
}
