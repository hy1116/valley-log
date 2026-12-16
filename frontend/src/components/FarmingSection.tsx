import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { Catalog, FarmerProgress, SaveProgress, SeasonId } from '../api'
import {
  FERTILIZERS, LOCATION_NAMES, SALE_MODES, SEASON_ORDER, SHOP_NAMES, cropProfit, defaultSettings, forecast, isSeason,
  type CropResult, type FertilizerId, type SaleMode, type Settings,
} from '../crops'
import { SEASONS, formatGold } from '../format'
import { itemImage } from '../itemImages'
import ListImage, { ImageCredit } from './ListImage'

type SortKey = 'name' | 'seed' | 'grow' | 'harvests' | 'profit' | 'perDay' | 'total'

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'name', label: '작물' },
  { key: 'seed', label: '씨앗', numeric: true },
  { key: 'grow', label: '자라는 기간', numeric: true },
  { key: 'harvests', label: '수확', numeric: true },
  { key: 'profit', label: '한 칸 이익', numeric: true },
  { key: 'perDay', label: '하루당', numeric: true },
  { key: 'total', label: '합계', numeric: true },
]

function sortValue(r: CropResult, key: SortKey, name: string): number | string {
  switch (key) {
    case 'name': return name
    case 'seed': return r.seedPrice ?? Number.MAX_SAFE_INTEGER
    case 'grow': return r.growDays
    case 'harvests': return r.harvests
    case 'perDay': return r.perDay
    default: return r.profit
  }
}

export default function FarmingSection({ catalog, progress, farmer }: { catalog: Catalog; progress: SaveProgress; farmer: FarmerProgress }) {
  const farmSeason: SeasonId = isSeason(progress.date.season) ? progress.date.season : 'spring'
  const [settings, setSettings] = useState<Settings>(() => defaultSettings(progress, farmer))
  const [tiles, setTiles] = useState(100)
  const [buyableOnly, setBuyableOnly] = useState(true)
  const [hasImages, setHasImages] = useState(false)
  const onImage = () => setHasImages(true)
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'perDay', desc: true })
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }))
  const today = settings.season === farmSeason && settings.startDay === progress.date.day
  const nameOf = (r: CropResult) => cropName(catalog, r)

  const rows = useMemo(() => {
    const results = catalog.crops
      .filter((c) => !buyableOnly || Object.keys(c.seedPrices).length > 0)
      .map((c) => cropProfit(c, settings))
      .filter((r): r is CropResult => r != null)
    const direction = sort.desc ? -1 : 1
    return results.sort((a, b) => {
      // 제때 수확할 수 없는 작물은 정렬 순서와 관계없이 맨 뒤로 보낸다.
      if ((a.harvests > 0) !== (b.harvests > 0)) return a.harvests > 0 ? -1 : 1
      const x = sortValue(a, sort.key, cropName(catalog, a))
      const y = sortValue(b, sort.key, cropName(catalog, b))
      return (typeof x === 'string' ? x.localeCompare(y as string, 'ko') : x - (y as number)) * direction
    })
  }, [catalog, settings, buyableOnly, sort])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' && key !== 'seed' && key !== 'grow' }))

  return (
    <div className="stack-lg">
      {progress.crops != null && <PlantedCrops catalog={catalog} progress={progress} settings={settings} onImage={onImage} />}
      <section className="stack">
        <div className="section-head">
          <div className="section-title">
            <h2 className="title-sm">작물 이익 계산</h2>
            <span className="muted small">한 칸 기준 예상치 · 계절이 끝날 때까지</span>
          </div>
          <div className="calc-settings">
            <label className="calc-field">
              <span className="label">계절</span>
              <span className="select">
                <select value={settings.anywhere ? 'anywhere' : settings.season} onChange={(e) => {
                  const value = e.target.value
                  if (value === 'anywhere') set('anywhere', true)
                  else setSettings((s) => ({ ...s, anywhere: false, season: value as SeasonId, startDay: value === farmSeason ? s.startDay : 1 }))
                }}>
                  {SEASON_ORDER.map((s) => <option key={s} value={s}>{SEASONS[s]}{s === farmSeason ? ' (지금)' : ''}</option>)}
                  <option value="anywhere">온실·진저섬 (계절 무관)</option>
                </select>
              </span>
            </label>
            <div className="calc-field">
              <span className="label">심는 날</span>
              <div className="row-tight">
                <div className="segmented" role="radiogroup" aria-label="심는 날">
                  <button type="button" role="radio" aria-checked={settings.startDay === 1} className={settings.startDay === 1 ? 'active' : ''}
                    onClick={() => set('startDay', 1)}>1일</button>
                  <button type="button" role="radio" aria-checked={today} className={today ? 'active' : ''}
                    onClick={() => setSettings((s) => ({ ...s, season: farmSeason, startDay: progress.date.day }))}>
                    오늘 ({SEASONS[farmSeason]} {progress.date.day}일)
                  </button>
                </div>
                <input className="calc-number" type="number" min={1} max={28} value={settings.startDay} aria-label="심는 날짜"
                  onChange={(e) => set('startDay', clamp(Number(e.target.value), 1, 28))} />
              </div>
            </div>
            <label className="calc-field">
              <span className="label">비료</span>
              <span className="select">
                <select value={settings.fertilizer} onChange={(e) => set('fertilizer', e.target.value as FertilizerId)}>
                  {Object.entries(FERTILIZERS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                </select>
              </span>
            </label>
            <label className="calc-field">
              <span className="label">판매 방식</span>
              <span className="select">
                <select value={settings.sale} onChange={(e) => set('sale', e.target.value as SaleMode)}>
                  {Object.entries(SALE_MODES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </span>
            </label>
            <label className="calc-field">
              <span className="label">농사 레벨</span>
              <input className="calc-number" type="number" min={0} max={14} value={settings.farmingLevel}
                onChange={(e) => set('farmingLevel', clamp(Number(e.target.value), 0, 14))} />
            </label>
            <label className="calc-field">
              <span className="label">칸 수</span>
              <input className="calc-number" type="number" min={1} max={10000} value={tiles}
                onChange={(e) => setTiles(clamp(Number(e.target.value), 1, 10000))} />
            </label>
          </div>
          <div className="now-filter">
            <span className="label">직업</span>
            <Chip on={settings.tiller} onClick={() => set('tiller', !settings.tiller)}>경작인 (+10%)</Chip>
            <Chip on={settings.agriculturist} onClick={() => set('agriculturist', !settings.agriculturist)}>농경학자 (성장 -10%)</Chip>
            <Chip on={settings.artisan} onClick={() => set('artisan', !settings.artisan)}>장인 (+40%)</Chip>
            <Chip on={buyableOnly} onClick={() => setBuyableOnly(!buyableOnly)}>살 수 있는 씨앗만</Chip>
          </div>
          <p className="muted small">
            {farmer.professions == null
              ? '직업은 모드를 업데이트하면 내 농장 값으로 채워져요.'
              : '직업은 내 농장 값이에요.'}
            {' '}추가 수확과 품질은 확률이라 평균으로 계산해요. 가공품은 기계 수가 충분하다고 보고, 비료값은 피에르 가격으로 한 번만 빼요.
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="empty">이 계절에 심을 수 있는 작물이 없어요.</p>
        ) : (
          <div className="table-wrap">
            <table className="calc-table">
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.key} className={c.numeric ? 'num' : ''} aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                      <button type="button" onClick={() => toggleSort(c.key)}>
                        {c.key === 'total' ? `${tiles.toLocaleString('ko-KR')}칸 합계` : c.label}
                        {sort.key === c.key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const short = r.harvests === 0
                  return (
                    <tr key={r.crop.id} className={short ? 'dim' : ''}>
                      <td>
                        <div className="calc-name">
                          <ListImage src={itemImage(r.crop.harvestId)} onLoad={onImage} />
                          <span>
                            <span className="calc-crop">{nameOf(r)}</span>
                            {r.product && <span className="tag">{r.product}</span>}
                            {r.crop.trellis && <span className="muted small"> · 지지대</span>}
                          </span>
                        </div>
                      </td>
                      <td className="num">
                        {r.seedPrice == null ? <span className="muted">—</span> : formatGold(r.seedPrice)}
                        {r.seedShop && <span className="muted small calc-sub">{SHOP_NAMES[r.seedShop] ?? r.seedShop}</span>}
                      </td>
                      <td className="num">
                        {r.growDays}일
                        {r.crop.regrowDays > 0 && <span className="muted small calc-sub">이후 {r.crop.regrowDays}일마다</span>}
                      </td>
                      <td className="num">{short ? <span className="muted">기간 부족</span> : `${r.harvests}번`}</td>
                      <td className="num">{short ? '—' : formatGold(Math.round(r.profit))}</td>
                      <td className="num">{short ? '—' : formatGold(Math.round(r.perDay))}</td>
                      <td className="num">{short ? '—' : formatGold(Math.round(r.profit * tiles))}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {hasImages && <ImageCredit />}
    </div>
  )
}

/** 지금 심어진 작물과 이번 계절에 더 벌어 줄 돈(계산기 설정 기준). */
function PlantedCrops({ catalog, progress, settings, onImage }: {
  catalog: Catalog
  progress: SaveProgress
  settings: Settings
  onImage: () => void
}) {
  const rows = (progress.crops ?? []).map((c) => forecast(c, catalog, progress, settings))
  const total = rows.reduce((sum, r) => sum + r.revenue, 0)
  const tiles = rows.reduce((sum, r) => sum + r.planted.tiles, 0)
  const locations = [...new Set(rows.map((r) => r.planted.location))]
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">지금 심어진 작물</h2>
          <span className="muted small">{tiles.toLocaleString('ko-KR')}칸 · 계절 끝까지 예상 {formatGold(Math.round(total))}</span>
        </div>
        <p className="muted small">물을 매일 준다고 보고 계산해요. 판매 방식과 직업은 아래 계산기 설정을 따라요.</p>
      </div>
      {rows.length === 0 ? (
        <p className="empty">심어진 작물이 없어요.</p>
      ) : locations.map((location) => (
        <div key={location} className="stack-sm">
          <h3 className="group-title">{LOCATION_NAMES[location] ?? location}</h3>
          <div className="table-wrap">
            <table className="calc-table">
              <thead>
                <tr>
                  <th>작물</th>
                  <th className="num">칸</th>
                  <th className="num">수확</th>
                  <th>비료</th>
                  <th>상태</th>
                  <th className="num">계절 끝까지 예상</th>
                </tr>
              </thead>
              <tbody>
                {rows.filter((r) => r.planted.location === location).map((r) => {
                  const p = r.planted
                  return (
                    <tr key={`${p.seedId}-${p.daysToHarvest}-${p.fertilizer}-${p.watered}-${p.dead}`} className={p.dead ? 'dim' : ''}>
                      <td>
                        <div className="calc-name">
                          {p.harvestId && <ListImage src={itemImage(p.harvestId)} onLoad={onImage} />}
                          <span className="calc-crop">{r.name}</span>
                        </div>
                      </td>
                      <td className="num">{p.tiles.toLocaleString('ko-KR')}</td>
                      <td className="num">
                        {p.daysToHarvest == null ? '—' : p.daysToHarvest === 0
                          ? <span className="status-pill done">오늘</span> : `D-${p.daysToHarvest}`}
                      </td>
                      <td>{r.fertilizer ?? <span className="muted">—</span>}</td>
                      <td>
                        {p.dead && <span className="warn-text">시듦</span>}
                        {r.tooLate && <span className="warn-text">계절 안에 못 자람</span>}
                        {r.thirsty && <span className="warn-text">물 안 줌</span>}
                        {!p.dead && !r.tooLate && !r.thirsty && <span className="muted">—</span>}
                      </td>
                      <td className="num">
                        {r.harvests > 0 ? <>{formatGold(Math.round(r.revenue))}<span className="muted small calc-sub">{r.harvests}번 수확</span></> : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  )
}

function cropName(catalog: Catalog, r: CropResult) {
  return catalog.details.crops?.[r.crop.id]?.nameKo ?? r.crop.name
}

function clamp(value: number, min: number, max: number) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`chip-toggle${on ? ' active' : ''}`} aria-pressed={on} onClick={onClick}>{children}</button>
  )
}
