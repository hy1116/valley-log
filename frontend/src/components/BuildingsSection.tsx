import { Check, Download, Hammer, House } from 'lucide-react'
import { Fragment, useState } from 'react'
import { MOD_UPDATE_URL, type Catalog, type FarmBuilding, type SaveProgress } from '../api'
import { buildingStatuses, robinIsBusy, shortfall, type Cost } from '../buildings'
import { formatGold } from '../format'
import { KeepFolder } from './ModUpdate'
import ProgressBar from './ProgressBar'

/** 농가 업그레이드, 순서대로(1~3단계). */
const HOUSE_UPGRADES: { name: string; what: string; price: number; materials: { id: string; count: number }[] }[] = [
  { name: '1단계', what: '부엌이 생겨요 (요리 가능)', price: 10000, materials: [{ id: '388', count: 450 }] },
  { name: '2단계', what: '아기 방이 생겨요', price: 65000, materials: [{ id: '709', count: 100 }] },
  { name: '3단계', what: '지하 저장고가 생겨요 (숙성 통)', price: 100000, materials: [] },
]

/** 목공소에서 주문하는 로빈의 마을 공사. */
const TOWN_UPGRADES: { key: 'pamHouse' | 'shortcuts'; name: string; price: number; materials: { id: string; count: number }[] }[] = [
  { key: 'pamHouse', name: '팸의 집', price: 500000, materials: [{ id: '388', count: 950 }] },
  { key: 'shortcuts', name: '마을 지름길', price: 300000, materials: [] },
]

/** 로빈에게 맡길 수 있는 일 하나. */
interface Job {
  key: string
  name: string
  what?: string
  cost: Cost
  done: boolean
  doneLabel?: string
  /** 진행 중일 때 끝나기까지의 일수. */
  days: number | null
  /** 먼저 해야 하는 일. 없으면 null. */
  needs: string | null
  /** 지금 주문할 수 있을 때 하는 말. */
  readyLabel: string
  /** 끝난 뒤에 다시 주문할 수 있다. */
  repeatable?: boolean
}

type Readiness = { kind: 'ready' } | { kind: 'waiting'; text: string } | null

function Status({ done, days, label }: { done: boolean; days: number | null; label?: string }) {
  if (days != null) return <span className="status-pill">{days === 0 ? '내일 완공' : `공사 중 D-${days}`}</span>
  if (done) return <span className="status-pill done"><Check size={12} strokeWidth={3} /> {label ?? '완료'}</span>
  return <span className="muted small">아직</span>
}

export default function BuildingsSection({ catalog, progress }: { catalog: Catalog; progress: SaveProgress }) {
  const [readyOnly, setReadyOnly] = useState(false)
  const data = progress.buildings
  if (!data) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Hammer size={20} /></span>
        <h2 className="title-sm">건축물 정보가 없어요</h2>
        <p className="muted">Valley Log 모드를 최신 버전으로 업데이트하면 표시돼요. 세이브 파일을 다시 올려도 돼요.</p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
        <KeepFolder />
      </div>
    )
  }
  const owned = progress.itemsOwned
  const money = (progress.farmers.find((f) => f.host) ?? progress.farmers[0])?.money ?? 0
  const busy = robinIsBusy(data)
  const itemName = (id: string) => catalog.details.items?.[id] ?? id
  const statuses = buildingStatuses(catalog, data)
  const reached = statuses.filter((s) => s.reached).length
  const nameOf = (b: FarmBuilding) => catalog.details.buildings?.[b.id]?.nameKo ?? b.name
  const byId = new Map(catalog.buildings.map((b) => [b.id, b]))
  // 다른 모드의 건물(또는 농가, 온실 등)은 종류 이름으로 나열한다.
  const others = [...new Set(data.farm.map((b) => b.type).filter((t) => !byId.has(t) && !BUILT_IN.has(t)))]

  /** 지금 주문할 수 있는지. 할 말이 없으면 null. */
  function readiness(job: Job): Readiness {
    if (!owned || job.days != null || (job.done && !job.repeatable)) return null
    const missing = shortfall(job.cost, money, owned)
    // 이미 있는 것에는 하나 더 지을 수 있다는 말만 보여 준다.
    if (job.done && (job.needs || missing || busy)) return null
    if (job.needs) return { kind: 'waiting', text: job.needs }
    if (missing) {
      const parts = [
        ...(missing.gold > 0 ? [formatGold(missing.gold)] : []),
        ...missing.materials.map((m) => `${itemName(m.id)} ${m.count.toLocaleString('ko-KR')}`),
      ]
      return { kind: 'waiting', text: `부족: ${parts.join(' · ')}` }
    }
    if (busy) return { kind: 'waiting', text: '골드와 재료는 충분해요. 로빈이 하던 공사를 마치면 맡길 수 있어요' }
    return { kind: 'ready' }
  }

  const house: Job[] = HOUSE_UPGRADES.map((u, i) => ({
    key: `house-${i + 1}`,
    name: u.name,
    what: u.what,
    cost: u,
    done: data.houseUpgradeLevel > i,
    days: data.houseUpgradeDaysLeft != null && data.houseUpgradeLevel === i ? data.houseUpgradeDaysLeft : null,
    needs: data.houseUpgradeLevel < i ? `${i}단계부터 해야 해요` : null,
    readyLabel: '지금 업그레이드할 수 있어요',
  }))

  const farm: Job[] = statuses.map((s) => {
    const from = s.building.upgradeFrom ? byId.get(s.building.upgradeFrom) : undefined
    const hasBase = !from || data.farm.some((b) => b.type === from.id && b.constructionDaysLeft == null && b.upgradeDaysLeft == null)
    return {
      key: s.building.id,
      name: nameOf(s.building),
      what: from && `${nameOf(from)}에서 업그레이드`,
      cost: s.building,
      done: s.reached,
      doneLabel: s.owned > 0 ? `${s.owned}개` : '업그레이드함',
      days: s.inProgress,
      needs: hasBase || !from ? null : `먼저 필요한 건물: ${nameOf(from)}`,
      readyLabel: from ? '지금 업그레이드할 수 있어요' : s.owned > 0 ? '하나 더 지을 수 있어요' : '지금 지을 수 있어요',
      repeatable: true,
    }
  })

  const center = progress.communityCenter
  const townNeeds = data.houseUpgradeLevel < HOUSE_UPGRADES.length
    ? '농가 3단계 업그레이드부터 해야 해요'
    // 조자 루트에서는 개발 신청서가 얼마나 진행됐는지 알 수 없다.
    : !center || center.joja ? '마을회관이나 조자 개발을 모두 마쳐야 맡길 수 있어요 (완료했는지는 확인할 수 없어요)'
      : center.completed < center.total ? '마을회관을 모두 복구해야 해요' : null
  const town: Job[] = TOWN_UPGRADES.map((u) => ({
    key: u.key,
    name: u.name,
    cost: u,
    done: data[u.key],
    days: null,
    needs: townNeeds ?? (u.key === 'shortcuts' && !data.pamHouse ? '팸의 집부터 지어야 해요' : null),
    readyLabel: '지금 맡길 수 있어요',
  }))

  const groups = [
    { title: <><House size={14} className="inline-icon" /> 농가 업그레이드 <span className="muted">호스트 기준</span></>, key: 'house', jobs: house },
    { title: '농장 건물', key: 'farm', jobs: farm },
    { title: '마을 공사', key: 'town', jobs: town },
  ].map((g) => ({ ...g, jobs: g.jobs.map((job) => ({ job, readiness: readiness(job) })) }))
  const readyCount = groups.flatMap((g) => g.jobs).filter((j) => j.readiness?.kind === 'ready').length
  const shown = groups
    .map((g) => ({ ...g, jobs: readyOnly ? g.jobs.filter((j) => j.readiness?.kind === 'ready') : g.jobs }))
    .filter((g) => g.jobs.length > 0)

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">로빈의 건축물</h2>
          <span className="muted small">{reached} / {statuses.length} 지어 봄 · 농장 공용</span>
        </div>
        <ProgressBar done={reached} total={statuses.length} />
        {owned && (
          <>
            <div className="now-filter">
              <button type="button" className={`chip-toggle${readyOnly ? ' active' : ''}`} aria-pressed={readyOnly} onClick={() => setReadyOnly(!readyOnly)}>
                <Hammer size={14} /> 지금 가능한 것만
              </button>
              <span className="muted small">
                {busy ? '로빈이 공사 중이라 지금은 새로 맡길 수 없어요' : `${readyCount}개 가능 · 한 번에 하나만 맡길 수 있어요`}
              </span>
            </div>
            <p className="muted small">호스트의 골드({formatGold(money)})와 소지품·상자의 재료로 계산해요. 맡길 때는 재료를 직접 들고 가야 해요.</p>
          </>
        )}
      </div>

      {shown.length === 0 && <p className="empty">지금 맡길 수 있는 공사가 없어요.</p>}
      {shown.map((g) => (
        <Fragment key={g.key}>
          <h3 className="group-title">{g.title}</h3>
          <div className="goal-grid">
            {g.jobs.map(({ job, readiness: r }) => (
              <div key={job.key} className={`card goal${job.done ? ' done' : ''}`}>
                <div className="bundle-head">
                  <span className="bundle-name">{job.name}</span>
                  <Status done={job.done} days={job.days} label={job.doneLabel} />
                </div>
                {job.what && <p className="muted small">{job.what}</p>}
                <p className="muted small">
                  {[formatGold(job.cost.price), ...job.cost.materials.map((m) => `${itemName(m.id)} ${m.count.toLocaleString('ko-KR')}`)].join(' · ')}
                </p>
                {r?.kind === 'ready' && <p className="small owned-note"><Check size={13} /> {job.readyLabel}</p>}
                {r?.kind === 'waiting' && <p className="small">{r.text}</p>}
              </div>
            ))}
          </div>
        </Fragment>
      ))}

      {!readyOnly && others.length > 0 && (
        <p className="muted small">다른 건물: {others.join(', ')}</p>
      )}
    </section>
  )
}

/** 모든 농장에 있거나 로빈이 짓지 않는 건물. */
const BUILT_IN = new Set(['Farmhouse', 'Greenhouse', 'Earth Obelisk', 'Water Obelisk', 'Desert Obelisk', 'Island Obelisk', 'Junimo Hut', 'Gold Clock'])
