import { Check, Download, Hammer, House } from 'lucide-react'
import { MOD_UPDATE_URL, type BuildingsData, type Catalog, type FarmBuilding } from '../api'
import { buildingStatuses } from '../buildings'
import { formatGold } from '../format'
import ProgressBar from './ProgressBar'

/** Farmhouse upgrades, in order (level 1–3). */
const HOUSE_UPGRADES: { name: string; what: string; price: number; materials: { id: string; count: number }[] }[] = [
  { name: '1단계', what: '부엌이 생겨요 (요리 가능)', price: 10000, materials: [{ id: '388', count: 450 }] },
  { name: '2단계', what: '아기 방이 생겨요', price: 65000, materials: [{ id: '709', count: 100 }] },
  { name: '3단계', what: '지하 저장고가 생겨요 (숙성 통)', price: 100000, materials: [] },
]

/** Robin's town projects, ordered at the carpenter's shop. */
const TOWN_UPGRADES: { key: 'pamHouse' | 'shortcuts'; name: string; price: number; materials: { id: string; count: number }[] }[] = [
  { key: 'pamHouse', name: '팸의 집', price: 500000, materials: [{ id: '388', count: 950 }] },
  { key: 'shortcuts', name: '마을 지름길', price: 300000, materials: [] },
]

function Cost({ catalog, price, materials }: { catalog: Catalog; price: number; materials: { id: string; count: number }[] }) {
  return (
    <p className="muted small">
      {[formatGold(price), ...materials.map((m) => `${catalog.details.items?.[m.id] ?? m.id} ${m.count.toLocaleString('ko-KR')}`)].join(' · ')}
    </p>
  )
}

function Status({ done, days, label }: { done: boolean; days: number | null; label?: string }) {
  if (days != null) return <span className="status-pill">{days === 0 ? '내일 완공' : `공사 중 D-${days}`}</span>
  if (done) return <span className="status-pill done"><Check size={12} strokeWidth={3} /> {label ?? '완료'}</span>
  return <span className="muted small">아직</span>
}

export default function BuildingsSection({ catalog, data }: { catalog: Catalog; data: BuildingsData | null | undefined }) {
  if (!data) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Hammer size={20} /></span>
        <h2 className="title-sm">건축물 정보가 없어요</h2>
        <p className="muted">Valley Log 모드를 최신 버전으로 업데이트하면 표시돼요. 세이브 파일을 다시 올려도 돼요.</p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
      </div>
    )
  }
  const statuses = buildingStatuses(catalog, data)
  const reached = statuses.filter((s) => s.reached).length
  const nameOf = (b: FarmBuilding) => catalog.details.buildings?.[b.id]?.nameKo ?? b.name
  const byId = new Map(catalog.buildings.map((b) => [b.id, b]))
  // Buildings of other mods (or the farmhouse, greenhouse and the like) are listed by their type.
  const others = [...new Set(data.farm.map((b) => b.type).filter((t) => !byId.has(t) && !BUILT_IN.has(t)))]
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">로빈의 건축물</h2>
          <span className="muted small">{reached} / {statuses.length} 지어 봄 · 농장 공용</span>
        </div>
        <ProgressBar done={reached} total={statuses.length} />
      </div>

      <h3 className="group-title"><House size={14} className="inline-icon" /> 농가 업그레이드 <span className="muted">호스트 기준</span></h3>
      <div className="goal-grid">
        {HOUSE_UPGRADES.map((u, i) => {
          const level = i + 1
          const done = data.houseUpgradeLevel >= level
          const building = data.houseUpgradeDaysLeft != null && data.houseUpgradeLevel === level - 1 ? data.houseUpgradeDaysLeft : null
          return (
            <div key={u.name} className={`card goal${done ? ' done' : ''}`}>
              <div className="bundle-head">
                <span className="bundle-name">{u.name}</span>
                <Status done={done} days={building} />
              </div>
              <p className="small">{u.what}</p>
              <Cost catalog={catalog} price={u.price} materials={u.materials} />
            </div>
          )
        })}
      </div>

      <h3 className="group-title">농장 건물</h3>
      <div className="goal-grid">
        {statuses.map((s) => (
          <div key={s.building.id} className={`card goal${s.reached ? ' done' : ''}`}>
            <div className="bundle-head">
              <span className="bundle-name">{nameOf(s.building)}</span>
              <Status done={s.reached} days={s.inProgress} label={s.owned > 0 ? `${s.owned}개` : '업그레이드함'} />
            </div>
            {s.building.upgradeFrom && byId.get(s.building.upgradeFrom) && (
              <p className="muted small">{nameOf(byId.get(s.building.upgradeFrom) as FarmBuilding)}에서 업그레이드</p>
            )}
            <Cost catalog={catalog} price={s.building.price} materials={s.building.materials} />
          </div>
        ))}
      </div>

      <h3 className="group-title">마을 공사</h3>
      <div className="goal-grid">
        {TOWN_UPGRADES.map((u) => (
          <div key={u.key} className={`card goal${data[u.key] ? ' done' : ''}`}>
            <div className="bundle-head">
              <span className="bundle-name">{u.name}</span>
              <Status done={data[u.key]} days={null} />
            </div>
            <Cost catalog={catalog} price={u.price} materials={u.materials} />
          </div>
        ))}
      </div>

      {others.length > 0 && (
        <p className="muted small">다른 건물: {others.join(', ')}</p>
      )}
    </section>
  )
}

/** Buildings every farm has or that are not Robin's to build. */
const BUILT_IN = new Set(['Farmhouse', 'Greenhouse', 'Earth Obelisk', 'Water Obelisk', 'Desert Obelisk', 'Island Obelisk', 'Junimo Hut', 'Gold Clock'])
