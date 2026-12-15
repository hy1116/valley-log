import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { Catalog, FarmerProgress, SaveProgress, SeasonId } from '../api'
import {
  FERTILIZERS, SALE_MODES, SEASON_ORDER, SHOP_NAMES, cropProfit,
  type CropResult, type FertilizerId, type SaleMode, type Settings,
} from '../crops'
import { SEASONS, formatGold } from '../format'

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

function isSeason(value: string): value is SeasonId {
  return (SEASON_ORDER as string[]).includes(value)
}

export default function FarmingSection({ catalog, progress, farmer }: { catalog: Catalog; progress: SaveProgress; farmer: FarmerProgress }) {
  const farmSeason: SeasonId = isSeason(progress.date.season) ? progress.date.season : 'spring'
  const professions = new Set(farmer.professions ?? [])
  const [settings, setSettings] = useState<Settings>(() => ({
    season: farmSeason,
    startDay: progress.date.day,
    anywhere: false,
    farmingLevel: farmer.skills?.farming.level ?? 0,
    fertilizer: 'none',
    tiller: professions.has(TILLER),
    agriculturist: professions.has(AGRICULTURIST),
    artisan: professions.has(ARTISAN),
    sale: 'raw',
  }))
  const [tiles, setTiles] = useState(100)
  const [buyableOnly, setBuyableOnly] = useState(true)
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
      // Crops that cannot be harvested in time go last, whatever the order.
      if ((a.harvests > 0) !== (b.harvests > 0)) return a.harvests > 0 ? -1 : 1
      const x = sortValue(a, sort.key, cropName(catalog, a))
      const y = sortValue(b, sort.key, cropName(catalog, b))
      return (typeof x === 'string' ? x.localeCompare(y as string, 'ko') : x - (y as number)) * direction
    })
  }, [catalog, settings, buyableOnly, sort])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' && key !== 'seed' && key !== 'grow' }))

  return (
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
                      <span className="calc-crop">{nameOf(r)}</span>
                      {r.product && <span className="tag">{r.product}</span>}
                      {r.crop.trellis && <span className="muted small"> · 지지대</span>}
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
  )
}

// Profession ids the game uses (Farmer.tiller etc.).
const TILLER = 1
const ARTISAN = 4
const AGRICULTURIST = 5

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
