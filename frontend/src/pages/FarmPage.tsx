import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, api, type Catalog, type FarmerProgress, type SaveProgress } from '../api'
import ChecklistGrid, { type ChecklistItem } from '../components/ChecklistGrid'
import FriendshipList from '../components/FriendshipList'
import { isMaxed } from '../friendship'
import LiveBadge from '../components/LiveBadge'
import SummaryCard from '../components/SummaryCard'
import { formatAgo, formatGameDate, formatGold } from '../format'
import { rememberFarm } from '../recentFarms'
import { useLiveFarm } from '../useLiveFarm'

type Section = 'fish' | 'museum' | 'friends'

const FISH_BADGES: Record<string, string> = { CRAB_POT: '통발', LEGENDARY: '전설' }
const HIGHLIGHT_MS = 4000

/** Ids that became completed between two progress states, for a short "just done" highlight. */
function newlyDone(previous: SaveProgress | null, next: SaveProgress, farmerIndex: number): Set<string> {
  if (!previous) return new Set()
  const before = new Set<string>([
    ...previous.museum.completedIds,
    ...(previous.farmers[farmerIndex]?.fish.completedIds ?? []),
    ...(previous.farmers[farmerIndex]?.friendships.filter(isMaxed).map((f) => f.villagerId) ?? []),
  ])
  const after = [
    ...next.museum.completedIds,
    ...(next.farmers[farmerIndex]?.fish.completedIds ?? []),
    ...(next.farmers[farmerIndex]?.friendships.filter(isMaxed).map((f) => f.villagerId) ?? []),
  ]
  return new Set(after.filter((id) => !before.has(id)))
}

export default function FarmPage() {
  const { farmId = '' } = useParams()
  // Remount per farm so live connection, selection and highlights start fresh.
  return <FarmDashboard key={farmId} farmId={farmId} />
}

function FarmDashboard({ farmId }: { farmId: string }) {
  const { farm, status, error } = useLiveFarm(farmId)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [farmerIndex, setFarmerIndex] = useState(0)
  const [section, setSection] = useState<Section>('fish')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [highlight, setHighlight] = useState<Set<string>>(new Set())
  const [now, setNow] = useState(() => Date.now())
  const previous = useRef<SaveProgress | null>(null)

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => setCatalog(null))
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  const progress = farm?.progress ?? null
  const displayName = farm?.name ?? progress?.farmName ?? '이름 없는 농장'

  useEffect(() => {
    if (farm) rememberFarm({ id: farm.id, name: displayName })
  }, [farm, displayName])

  useEffect(() => {
    if (!progress) return
    const changed = newlyDone(previous.current, progress, farmerIndex)
    previous.current = progress
    if (changed.size === 0) return
    setHighlight(changed)
    const timer = setTimeout(() => setHighlight(new Set()), HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [progress, farmerIndex])

  const fishItems = useMemo<ChecklistItem[]>(
    () =>
      (catalog?.fish ?? [])
        .filter((f) => f.type !== 'LEGENDARY_FAMILY')
        .map((f) => ({ id: f.id, name: f.name, badge: FISH_BADGES[f.type] })),
    [catalog],
  )
  const artifacts = useMemo<ChecklistItem[]>(
    () => (catalog?.museum ?? []).filter((m) => m.kind === 'ARTIFACT'),
    [catalog],
  )
  const minerals = useMemo<ChecklistItem[]>(
    () => (catalog?.museum ?? []).filter((m) => m.kind === 'MINERAL'),
    [catalog],
  )

  if (error instanceof ApiError && error.status === 404) {
    return (
      <Shell>
        <div className="card notice">
          <h2>농장을 찾을 수 없어요</h2>
          <p>주소의 농장 ID를 확인해 주세요.</p>
          <Link to="/" className="button">처음으로</Link>
        </div>
      </Shell>
    )
  }

  const farmer: FarmerProgress | undefined = progress?.farmers[Math.min(farmerIndex, progress.farmers.length - 1)]
  const museumDone = new Set(progress?.museum.completedIds ?? [])
  const fishDone = new Set(farmer?.fish.completedIds ?? [])
  const friendsMaxed = farmer?.friendships.filter(isMaxed).length ?? 0

  return (
    <Shell>
      <header className="farm-header">
        <div>
          <h1>{farm ? displayName : '불러오는 중…'}</h1>
          <p className="farm-meta">
            {progress && <span>{formatGameDate(progress.date)}</span>}
            {progress?.gameVersion && <span>v{progress.gameVersion}</span>}
            <span>마지막 동기화: {formatAgo(farm?.lastReceivedAt ?? null, now)}</span>
          </p>
        </div>
        <LiveBadge status={status} />
      </header>

      {farm && !progress && <WaitingForData farmId={farm.id} />}

      {progress && farmer && (
        <>
          {progress.farmers.length > 1 && (
            <nav className="tabs farmer-tabs" aria-label="농부 선택">
              {progress.farmers.map((f, i) => (
                <button
                  type="button"
                  key={`${f.name}-${i}`}
                  className={i === farmerIndex ? 'tab active' : 'tab'}
                  onClick={() => setFarmerIndex(i)}
                >
                  {f.name}
                  {f.host && <span className="badge">호스트</span>}
                </button>
              ))}
            </nav>
          )}

          <section className="farmer-stats">
            <span>💰 보유 {formatGold(farmer.money)}</span>
            <span>📈 총 수익 {formatGold(farmer.totalMoneyEarned)}</span>
          </section>

          <section className="summary-grid">
            <SummaryCard label="🐟 물고기" done={farmer.fish.completed} total={farmer.fish.total}
              active={section === 'fish'} onClick={() => setSection('fish')} />
            <SummaryCard label="🏛️ 박물관 (공용)" done={progress.museum.completed} total={progress.museum.total}
              active={section === 'museum'} onClick={() => setSection('museum')} />
            <SummaryCard label="💖 최고 하트 주민" done={friendsMaxed} total={farmer.friendships.length}
              active={section === 'friends'} onClick={() => setSection('friends')} />
          </section>

          <section className="card">
            <div className="section-toolbar">
              <h2>{{ fish: '물고기 도감', museum: '박물관 기증', friends: '주민 호감도' }[section]}</h2>
              <label className="toggle">
                <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
                미완료만 보기
              </label>
            </div>

            {!catalog && <p className="empty">도감 데이터를 불러오는 중…</p>}
            {catalog && section === 'fish' && (
              <ChecklistGrid items={fishItems} doneIds={fishDone} highlightIds={highlight} onlyMissing={onlyMissing} />
            )}
            {catalog && section === 'museum' && (
              <>
                <h3>유물 ({artifacts.filter((a) => museumDone.has(a.id)).length} / {artifacts.length})</h3>
                <ChecklistGrid items={artifacts} doneIds={museumDone} highlightIds={highlight} onlyMissing={onlyMissing} />
                <h3>광물 ({minerals.filter((m) => museumDone.has(m.id)).length} / {minerals.length})</h3>
                <ChecklistGrid items={minerals} doneIds={museumDone} highlightIds={highlight} onlyMissing={onlyMissing} />
              </>
            )}
            {catalog && section === 'friends' && (
              <FriendshipList friendships={farmer.friendships} villagers={catalog.villagers}
                onlyMissing={onlyMissing} highlightIds={highlight} />
            )}
          </section>
        </>
      )}
    </Shell>
  )
}

function WaitingForData({ farmId }: { farmId: string }) {
  return (
    <div className="card notice">
      <h2>아직 받은 데이터가 없어요</h2>
      <p>
        게임에 Valley Log 모드를 설치하고 이 농장의 토큰을 설정하면, 게임 진행 상황이 여기에 실시간으로 표시돼요.
        이 페이지를 열어 두면 데이터가 들어오는 즉시 갱신됩니다.
      </p>
      <p className="mono">농장 ID: {farmId}</p>
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <nav className="topbar">
        <Link to="/" className="brand">🌱 Valley Log</Link>
      </nav>
      <main className="container">{children}</main>
    </div>
  )
}
