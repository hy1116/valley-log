import { ArrowRight, Coins, CookingPot, Fish, Heart, Landmark, LayoutDashboard, Puzzle, Search, Sprout, TrendingUp, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { ApiError, api, type Catalog, type FarmerProgress, type InstalledMod, type SaveProgress } from '../api'
import Filters from '../components/Filters'
import { matches, type StatusFilter } from '../filters'
import FriendshipList from '../components/FriendshipList'
import ItemGrid, { type Item } from '../components/ItemGrid'
import LiveBadge from '../components/LiveBadge'
import ProgressBar from '../components/ProgressBar'
import { formatAgo, formatGameDate, formatGold, percent } from '../format'
import { isMaxed } from '../friendship'
import { rememberFarm } from '../recentFarms'
import { useLiveFarm } from '../useLiveFarm'

type Section = 'overview' | 'fish' | 'cooking' | 'museum' | 'friends' | 'mods'

const SECTIONS: { id: Section; label: string; icon: LucideIcon; path: string }[] = [
  { id: 'overview', label: '개요', icon: LayoutDashboard, path: '' },
  { id: 'fish', label: '물고기', icon: Fish, path: '/fish' },
  { id: 'cooking', label: '요리', icon: CookingPot, path: '/cooking' },
  { id: 'museum', label: '박물관', icon: Landmark, path: '/museum' },
  { id: 'friends', label: '호감도', icon: Heart, path: '/friends' },
  { id: 'mods', label: '모드', icon: Puzzle, path: '/mods' },
]

const FISH_TAGS: Record<string, string> = { CRAB_POT: '통발', LEGENDARY: '전설' }
const FLASH_MS = 4000

/** Ids that became completed between two progress states, briefly highlighted on live updates. */
function newlyDone(previous: SaveProgress | null, next: SaveProgress, farmerIndex: number): Set<string> {
  if (!previous) return new Set()
  const ids = (p: SaveProgress) => [
    ...p.museum.completedIds,
    ...(p.farmers[farmerIndex]?.fish.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.cooking.cooked.completedIds ?? []),
    ...(p.farmers[farmerIndex]?.friendships.filter(isMaxed).map((f) => f.villagerId) ?? []),
  ]
  const before = new Set(ids(previous))
  return new Set(ids(next).filter((id) => !before.has(id)))
}

export default function FarmPage() {
  const { farmId = '', section = 'overview' } = useParams()
  const current = (SECTIONS.some((s) => s.id === section) ? section : 'overview') as Section
  // Remount per farm so the live connection, selection and highlights start fresh.
  return <FarmDashboard key={farmId} farmId={farmId} section={current} />
}

function FarmDashboard({ farmId, section }: { farmId: string; section: Section }) {
  const { farm, status, error } = useLiveFarm(farmId)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [farmerIndex, setFarmerIndex] = useState(0)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [now, setNow] = useState(() => Date.now())
  const previous = useRef<SaveProgress | null>(null)

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => setCatalog(null))
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  const progress = farm?.progress ?? null
  const farmName = farm?.name ?? progress?.farmName ?? '이름 없는 농장'

  useEffect(() => {
    if (farm) rememberFarm({ id: farm.id, name: farmName })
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
      <div className="center-page">
        <div className="card narrow">
          <h1 className="title-sm">농장을 찾을 수 없어요</h1>
          <p className="muted">주소의 농장 ID를 확인해 주세요.</p>
          <Link to="/" className="btn">처음으로</Link>
        </div>
      </div>
    )
  }

  const farmer = progress?.farmers[Math.min(farmerIndex, progress.farmers.length - 1)]
  const counts: Partial<Record<Section, [number, number]>> = progress && farmer
    ? {
        fish: [farmer.fish.completed, farmer.fish.total],
        cooking: [farmer.cooking.cooked.completed, farmer.cooking.cooked.total],
        museum: [progress.museum.completed, progress.museum.total],
        friends: [farmer.friendships.filter(isMaxed).length, farmer.friendships.length],
      }
    : {}
  const modCount = farm?.mods?.length
  const base = `/farms/${farmId}`

  return (
    <div className="layout">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="Valley Log 홈"><Sprout size={20} /><span className="brand-text">Valley Log</span></Link>
        <nav className="side-nav" aria-label="섹션">
          {SECTIONS.map(({ id, label, icon: Icon, path }) => (
            <NavLink key={id} to={base + path} end className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <Icon size={16} />
              <span>{label}</span>
              {counts[id] && <span className="nav-count">{counts[id][0]}/{counts[id][1]}</span>}
              {id === 'mods' && modCount != null && <span className="nav-count">{modCount}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-footer">
          <LiveBadge status={status} />
          <span className="muted small">동기화 {formatAgo(farm?.lastReceivedAt ?? null, now)}</span>
          {farm?.installId && <span className="muted small mono" title="SMAPI 콘솔에 표시되는 설치 ID">{farm.installId}</span>}
        </div>
      </aside>

      <div className="main">
        <header className="page-header">
          <div>
            <h1 className="title">{farm ? farmName : '불러오는 중…'}</h1>
            {progress && (
              <p className="subtitle">
                {formatGameDate(progress.date)}
                {progress.gameVersion && <> · v{progress.gameVersion}</>}
                {farm?.smapiVersion && <> · SMAPI {farm.smapiVersion}</>}
              </p>
            )}
          </div>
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
        </header>

        {farm && !progress && <WaitingForData farmId={farm.id} />}

        {progress && farmer && (
          <>
            {section === 'overview' && <Overview base={base} progress={progress} farmer={farmer} />}
            {section !== 'overview' && section !== 'mods' && !catalog && <p className="empty">도감 데이터를 불러오는 중…</p>}
            {section === 'fish' && catalog && <FishSection catalog={catalog} farmer={farmer} flash={flash} />}
            {section === 'cooking' && catalog && <CookingSection catalog={catalog} farmer={farmer} flash={flash} />}
            {section === 'museum' && catalog && <MuseumSection catalog={catalog} progress={progress} flash={flash} />}
            {section === 'friends' && catalog && <FriendsSection catalog={catalog} farmer={farmer} flash={flash} />}
            {section === 'mods' && <ModsSection mods={farm?.mods ?? null} />}
          </>
        )}
      </div>
    </div>
  )
}

function Overview({ base, progress, farmer }: { base: string; progress: SaveProgress; farmer: FarmerProgress }) {
  const maxed = farmer.friendships.filter(isMaxed).length
  return (
    <div className="stack-lg">
      <div className="stat-grid">
        <Stat icon={Coins} label="보유 골드" value={formatGold(farmer.money)} />
        <Stat icon={TrendingUp} label="총 수익" value={formatGold(farmer.totalMoneyEarned)} />
      </div>
      <div className="card-grid">
        <CollectionCard to={`${base}/fish`} icon={Fish} title="물고기" description="낚시·통발로 잡은 물고기"
          done={farmer.fish.completed} total={farmer.fish.total} />
        <CollectionCard to={`${base}/cooking`} icon={CookingPot} title="요리" description="한 번 이상 만들어 본 요리"
          done={farmer.cooking.cooked.completed} total={farmer.cooking.cooked.total} />
        <CollectionCard to={`${base}/museum`} icon={Landmark} title="박물관" description="유물·광물 기증 (농장 공용)"
          done={progress.museum.completed} total={progress.museum.total} />
        <CollectionCard to={`${base}/friends`} icon={Heart} title="호감도" description="최고 하트에 도달한 주민"
          done={maxed} total={farmer.friendships.length} />
      </div>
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

function SectionHeader({ title, done, total, children }: { title: string; done: number; total: number; children: ReactNode }) {
  return (
    <div className="section-head">
      <div className="section-title">
        <h2 className="title-sm">{title}</h2>
        <span className="muted small">{done} / {total} 완료 · {percent(done, total)}%</span>
      </div>
      <ProgressBar done={done} total={total} />
      {children}
    </div>
  )
}

function useFilter() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  return { query, setQuery, status, setStatus }
}

function FishSection({ catalog, farmer, flash }: { catalog: Catalog; farmer: FarmerProgress; flash: Set<string> }) {
  const f = useFilter()
  const done = new Set(farmer.fish.completedIds)
  const items = useMemo<Item[]>(
    () => catalog.fish.filter((x) => x.type !== 'LEGENDARY_FAMILY').map((x) => ({ id: x.id, name: x.name, badge: FISH_TAGS[x.type] })),
    [catalog],
  )
  return (
    <section className="stack">
      <SectionHeader title="물고기 도감" done={farmer.fish.completed} total={farmer.fish.total}>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="물고기 검색" />
      </SectionHeader>
      <ItemGrid items={items.filter((i) => matches(i.name, done.has(i.id), f.query, f.status))} doneIds={done} highlightIds={flash} />
    </section>
  )
}

function CookingSection({ catalog, farmer, flash }: { catalog: Catalog; farmer: FarmerProgress; flash: Set<string> }) {
  const f = useFilter()
  const cooked = new Set(farmer.cooking.cooked.completedIds)
  const known = new Set(farmer.cooking.knownIds)
  const learnedOnly = farmer.cooking.knownIds.filter((id) => !cooked.has(id)).length
  const items = useMemo<Item[]>(() => catalog.cooking.map((r) => ({ id: r.id, name: r.name })), [catalog])
  return (
    <section className="stack">
      <SectionHeader title="요리 도감" done={farmer.cooking.cooked.completed} total={farmer.cooking.cooked.total}>
        <p className="muted small">
          레시피만 알고 아직 만들지 않은 요리 {learnedOnly}개 · 모르는 레시피 {catalog.cooking.length - known.size}개
        </p>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="요리 검색" />
      </SectionHeader>
      <ItemGrid
        items={items.filter((i) => matches(i.name, cooked.has(i.id), f.query, f.status))}
        doneIds={cooked}
        highlightIds={flash}
        partial={{ ids: known, label: '레시피 보유' }}
      />
    </section>
  )
}

function MuseumSection({ catalog, progress, flash }: { catalog: Catalog; progress: SaveProgress; flash: Set<string> }) {
  const f = useFilter()
  const done = new Set(progress.museum.completedIds)
  const groups = [
    { title: '유물', items: catalog.museum.filter((m) => m.kind === 'ARTIFACT') },
    { title: '광물', items: catalog.museum.filter((m) => m.kind === 'MINERAL') },
  ]
  return (
    <section className="stack">
      <SectionHeader title="박물관 기증" done={progress.museum.completed} total={progress.museum.total}>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="유물·광물 검색" />
      </SectionHeader>
      {groups.map((g) => (
        <div key={g.title} className="stack-sm">
          <h3 className="group-title">
            {g.title} <span className="muted">{g.items.filter((i) => done.has(i.id)).length} / {g.items.length}</span>
          </h3>
          <ItemGrid items={g.items.filter((i) => matches(i.name, done.has(i.id), f.query, f.status))} doneIds={done} highlightIds={flash} />
        </div>
      ))}
    </section>
  )
}

function FriendsSection({ catalog, farmer, flash }: { catalog: Catalog; farmer: FarmerProgress; flash: Set<string> }) {
  const f = useFilter()
  const marriageable = new Set(catalog.villagers.filter((v) => v.marriageable).map((v) => v.id))
  const maxed = farmer.friendships.filter(isMaxed).length
  return (
    <section className="stack">
      <SectionHeader title="주민 호감도" done={maxed} total={farmer.friendships.length}>
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="주민 검색" />
      </SectionHeader>
      <FriendshipList
        friendships={farmer.friendships.filter((x) => matches(x.name, isMaxed(x), f.query, f.status))}
        marriageable={marriageable}
        highlightIds={flash}
      />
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
          <span className="muted small">호스트 기준 {mods.length}개</span>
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
                <span className="mod-name">{m.name ?? m.id}</span>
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

function WaitingForData({ farmId }: { farmId: string }) {
  return (
    <div className="card empty-state">
      <span className="icon-box"><Sprout size={20} /></span>
      <h2 className="title-sm">아직 받은 데이터가 없어요</h2>
      <p className="muted">
        게임에 Valley Log 모드를 설치하고 이 농장의 토큰을 설정하면 진행 상황이 실시간으로 표시돼요.
        이 페이지를 열어 두면 데이터가 들어오는 즉시 갱신됩니다.
      </p>
      <code className="code-inline">{farmId}</code>
    </div>
  )
}
