import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, SaveProgress } from '../api'
import { DAYS_PER_SEASON } from '../crops'
import { formatGameDate, formatGold, percent } from '../format'
import { heartTotals } from '../friendship'
import { DAYS_PER_YEAR, dateOf, dayIndex, growthDays, journal, newEntries, type GrowthDay } from '../growth'
import { useFarmHistory } from '../useFarmHistory'
import ActivityCalendar from './ActivityCalendar'
import TimeChart from './TimeChart'

const RANGES = { season: '이번 계절', year: '올해', all: '전체' }
type Range = keyof typeof RANGES

const METRICS = { income: '수입', entries: '새로 채운 도감' }
type Metric = keyof typeof METRICS

const JOURNAL_PAGE = 10
const NAMES_SHOWN = 4

interface Props {
  farmId: string
  base: string
  /** Changes when new data arrives. */
  version: string | null | undefined
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}

export default function GrowthSection({ farmId, base, version, catalog, progress, farmer }: Props) {
  const { history, failed } = useFarmHistory(farmId, version)
  const [range, setRange] = useState<Range>('all')

  if (!history) return <p className="empty">{failed ? '성장 기록을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.' : '성장 기록을 불러오는 중…'}</p>
  const days = growthDays(history, farmer.uniqueId)
  if (days.length === 0) return <p className="empty">아직 기록이 없어요. 모드를 켜고 게임을 하면 그날부터 쌓여요.</p>

  const today = dayIndex(progress.date)
  const first = days[0].day
  const start = { season: today - (today % DAYS_PER_SEASON), year: today - (today % DAYS_PER_YEAR), all: first }[range]
  const from = Math.max(start, first)
  // At least a week, so the first days are not drawn as wide as the page.
  const to = Math.max(today, from + 6)
  const shown = days.filter((d) => d.day >= from)
  const charts = { days: shown, from, to }
  const context = { today, base, catalog, progress }

  return (
    <section className="stack-lg">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">성장 기록</h2>
          <span className="muted small">{formatGameDate(dateOf(first))}부터 {days.length.toLocaleString('ko-KR')}일 기록</span>
        </div>
        {days.length < 3 && <p className="muted">이제 막 기록을 시작했어요. 모드를 켜고 게임을 하면 하루에 하나씩 쌓여서 그래프가 채워져요.</p>}
        <div><Segmented label="기간" options={RANGES} value={range} onChange={setRange} /></div>
      </div>

      <Income {...charts} />
      <Collections {...charts} progress={progress} farmer={farmer} />
      <HeartsGrowth {...charts} farmer={farmer} />
      <DayTable days={shown} />
      <Calendar days={days} {...context} />
      <Journal key={range} days={shown} {...context} />
    </section>
  )
}

interface ChartsProps {
  days: GrowthDay[]
  from: number
  to: number
}

/** Average per day when the following days have no record. */
function dailyIncome(day: GrowthDay) {
  return day.income == null ? 0 : Math.round(day.income / day.incomeDays)
}

function Income({ days, from, to }: ChartsProps) {
  const known = days.filter((d) => d.income != null)
  const total = known.reduce((sum, d) => sum + (d.income ?? 0), 0)
  const best = known.filter((d) => d.incomeDays === 1).reduce<GrowthDay | null>((a, d) => (dailyIncome(d) > (a ? dailyIncome(a) : 0) ? d : a), null)
  return (
    <div className="card growth-card">
      <div className="growth-head">
        <h3 className="title-sm">수입</h3>
        <span className="muted small">
          이 기간 {formatGold(total)}
          {best && <> · 가장 많이 번 날 {formatGameDate(dateOf(best.day))} ({formatGold(dailyIncome(best))})</>}
        </span>
      </div>
      <h4 className="chart-title">하루 수입</h4>
      <TimeChart kind="bar" from={from} to={to} label="하루 수입"
        points={known.map((d) => ({ x: d.day, y: dailyIncome(d), days: d.incomeDays }))}
        format={(p) => (p.days && p.days > 1 ? `하루 평균 ${formatGold(p.y)}` : formatGold(p.y))} />
      {known.some((d) => d.incomeDays > 1) && (
        <p className="muted small">연한 막대는 기록이 없는 날이 섞인 기간이라 하루 평균으로 그렸어요.</p>
      )}
      <h4 className="chart-title">누적 수입</h4>
      <TimeChart kind="line" from={from} to={to} label="누적 수입"
        points={days.map((d) => ({ x: d.day, y: d.earned }))} format={(p) => formatGold(p.y)} />
    </div>
  )
}

function Collections({ days, from, to, progress, farmer }: ChartsProps & { progress: SaveProgress; farmer: FarmerProgress }) {
  const bundleTotal = (progress.communityCenter?.rooms ?? []).reduce((sum, r) => sum + r.bundles.length, 0)
  const charts: { title: string; total: number; count: (d: GrowthDay) => number | null }[] = [
    { title: '물고기', total: farmer.fish.total, count: (d) => d.farmer.fish },
    { title: '요리', total: farmer.cooking.cooked.total, count: (d) => d.farmer.cooking },
    { title: '제작', total: farmer.crafting?.crafted.total ?? 0, count: (d) => d.farmer.crafting },
    { title: '출하', total: farmer.shipping?.total ?? 0, count: (d) => d.farmer.shipping },
    { title: '박물관', total: progress.museum.total, count: (d) => d.museum },
    { title: '꾸러미', total: bundleTotal, count: (d) => d.bundles },
  ]
  return (
    <div className="card growth-card">
      <h3 className="title-sm">도감 완성도</h3>
      <div className="growth-multiples">
        {charts.filter((c) => c.total > 0).map(({ title, total, count }) => {
          const counts = days.flatMap((d) => {
            const n = count(d)
            return n == null ? [] : [{ x: d.day, n }]
          })
          const text = (n: number) => `${n} / ${total} · ${percent(n, total)}%`
          return (
            <div key={title}>
              <h4 className="chart-title">{title} {counts.length > 0 && <span className="muted">{text(counts[counts.length - 1].n)}</span>}</h4>
              <TimeChart kind="line" from={from} to={to} max={100} height={120} label={`${title} 완성도(%)`}
                points={counts.map(({ x, n }) => ({ x, y: (n / total) * 100 }))} format={(p) => text(Math.round((p.y * total) / 100))} />
            </div>
          )
        })}
      </div>
      <p className="muted small">세로축은 완성도(%)예요. 점선은 기록이 없는 날을 이은 거예요.</p>
    </div>
  )
}

function HeartsGrowth({ days, from, to, farmer }: ChartsProps & { farmer: FarmerProgress }) {
  const [hearts, total] = heartTotals(farmer.friendships)
  return (
    <div className="card growth-card">
      <div className="growth-head">
        <h3 className="title-sm">주민들에게 받은 하트</h3>
        <span className="muted small">{hearts} / {total} 하트</span>
      </div>
      <TimeChart kind="line" from={from} to={to} label="받은 하트" points={days.map((d) => ({ x: d.day, y: d.farmer.hearts }))}
        format={(p) => `${p.y} 하트`} />
      <p className="muted small">주민별 그래프는 호감도 탭에서 주민을 누르면 볼 수 있어요.</p>
    </div>
  )
}

/** The charts' numbers, for those who cannot use the charts. */
function DayTable({ days }: { days: GrowthDay[] }) {
  return (
    <details className="growth-table">
      <summary className="muted small">숫자를 표로 보기</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {['날짜', '수입', '누적 수입', '보유 골드', '물고기', '요리', '제작', '출하', '박물관', '꾸러미', '하트'].map((h) => <th key={h} scope="col">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day}>
                <th scope="row">{formatGameDate(dateOf(d.day))}</th>
                <td>{d.income == null ? '—' : formatGold(d.income)}{d.incomeDays > 1 && ` (${d.incomeDays}일)`}</td>
                <td>{formatGold(d.earned)}</td>
                <td>{formatGold(d.farmer.money)}</td>
                <td>{d.farmer.fish}</td>
                <td>{d.farmer.cooking}</td>
                <td>{d.farmer.crafting ?? '—'}</td>
                <td>{d.farmer.shipping ?? '—'}</td>
                <td>{d.museum}</td>
                <td>{d.bundles ?? '—'}</td>
                <td>{d.farmer.hearts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

interface Context {
  today: number
  base: string
  catalog: Catalog
  progress: SaveProgress
}

function Calendar({ days, ...context }: { days: GrowthDay[] } & Context) {
  const [metric, setMetric] = useState<Metric>('income')
  const [selected, setSelected] = useState<number | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const firstYear = dateOf(days[0].day).year
  const lastYear = dateOf(context.today).year
  const day = days.find((d) => d.day === selected)
  return (
    <div className="card growth-card">
      <div className="growth-head">
        <h3 className="title-sm">활동 달력</h3>
        <div className="growth-filters">
          {lastYear > firstYear && (
            <label className="select">
              <span className="sr-only">연도</span>
              <select value={picked ?? lastYear} onChange={(e) => setPicked(Number(e.target.value))}>
                {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i).map((y) => <option key={y} value={y}>{y}년차</option>)}
              </select>
            </label>
          )}
          <Segmented label="색으로 표시할 값" options={METRICS} value={metric} onChange={setMetric} />
        </div>
      </div>
      <ActivityCalendar days={days} year={picked ?? lastYear} selected={selected}
        onSelect={(d) => setSelected((s) => (s === d ? null : d))}
        value={metric === 'income' ? dailyIncome : newEntries}
        format={(v) => (metric === 'income' ? formatGold(v) : `${v}개`)} />
      {day ? <Entry day={day} {...context} /> : <p className="muted small">날짜를 누르면 그날 한 일을 볼 수 있어요.</p>}
    </div>
  )
}

function Journal({ days, ...context }: { days: GrowthDay[] } & Context) {
  const [count, setCount] = useState(JOURNAL_PAGE)
  // Days when nothing happened are left out, but not today: it is still going on.
  const entries = days
    .filter((d) => d.day === context.today || d.farmer.first || (d.income ?? 0) > 0 || journal(d, context.catalog, context.progress).length > 0)
    .reverse()
  return (
    <div className="card growth-card">
      <h3 className="title-sm">성장 일지</h3>
      <ol className="journal">
        {entries.slice(0, count).map((d) => <li key={d.day}><Entry day={d} {...context} /></li>)}
      </ol>
      {entries.length > count && (
        <button type="button" className="btn" onClick={() => setCount((n) => n + JOURNAL_PAGE)}>더 보기 ({entries.length - count}일 남음)</button>
      )}
    </div>
  )
}

/** One day of the journal. */
function Entry({ day, today, base, catalog, progress }: { day: GrowthDay } & Context) {
  const lines = journal(day, catalog, progress)
  return (
    <div className="journal-entry">
      <div className="journal-date">
        <strong>{formatGameDate(dateOf(day.day))}</strong>
        {day.day === today && <span className="tag">오늘</span>}
        {day.since != null && day.since > 1 && <span className="muted small">{day.since}일 만의 기록</span>}
      </div>
      <ul>
        {day.income != null && day.income > 0 && (
          <li>
            <span className="journal-label">수입</span> {formatGold(day.income)}
            {day.incomeDays > 1 && <span className="muted"> (다음 기록까지 {day.incomeDays}일)</span>}
          </li>
        )}
        {lines.map((line) => <Line key={line.label} {...line} base={base} />)}
        {day.farmer.first && <li className="muted">기록을 시작한 날이에요.</li>}
        {!day.farmer.first && lines.length === 0 && !day.income && <li className="muted">새로 달라진 것이 없어요.</li>}
      </ul>
    </div>
  )
}

function Line({ label, items, base }: { label: string; items: { name: string; path?: string }[]; base: string }) {
  const [open, setOpen] = useState(false)
  const shown = open ? items : items.slice(0, NAMES_SHOWN)
  return (
    <li>
      <span className="journal-label">{label}</span>{' '}
      {shown.map(({ name, path }, i) => (
        <span key={i}>{i > 0 && ', '}{path ? <Link to={base + path}>{name}</Link> : name}</span>
      ))}
      {items.length > shown.length && (
        <> <button type="button" className="journal-more" onClick={() => setOpen(true)}>외 {items.length - shown.length}개</button></>
      )}
    </li>
  )
}

function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((key) => (
        <button key={key} type="button" className={value === key ? 'active' : ''} aria-pressed={value === key} onClick={() => onChange(key)}>
          {options[key]}
        </button>
      ))}
    </div>
  )
}
