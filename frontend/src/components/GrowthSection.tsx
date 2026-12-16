import { useState } from 'react'
import type { FarmerProgress, SaveProgress } from '../api'
import { DAYS_PER_SEASON } from '../crops'
import { formatGameDate, formatGold } from '../format'
import { heartTotals } from '../friendship'
import { DAYS_PER_YEAR, dateOf, dayIndex, growthDays, type GrowthDay } from '../growth'
import { useFarmHistory } from '../useFarmHistory'
import TimeChart from './TimeChart'

const RANGES = { season: '이번 계절', year: '올해', all: '전체' }
type Range = keyof typeof RANGES

interface Props {
  farmId: string
  /** Changes when new data arrives. */
  version: string | null | undefined
  progress: SaveProgress
  farmer: FarmerProgress
}

export default function GrowthSection({ farmId, version, progress, farmer }: Props) {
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

      <Gold {...charts} farmer={farmer} />
      <HeartsGrowth {...charts} farmer={farmer} />
      <DayTable days={shown} />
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

/**
 * The gold held and the income of each day, one above the other over the same days. Each has its own scale: the gold
 * saved up over years would flatten the income of a day.
 */
function Gold({ days, from, to, farmer }: ChartsProps & { farmer: FarmerProgress }) {
  const [day, setDay] = useState<number | null>(null)
  const shared = { day, onChange: setDay }
  const known = days.filter((d) => d.income != null)
  const total = known.reduce((sum, d) => sum + (d.income ?? 0), 0)
  const best = known.filter((d) => d.incomeDays === 1).reduce<GrowthDay | null>((a, d) => (dailyIncome(d) > (a ? dailyIncome(a) : 0) ? d : a), null)
  const incomeText = (d: GrowthDay) => (d.incomeDays > 1 ? `하루 평균 ${formatGold(dailyIncome(d))}` : formatGold(dailyIncome(d)))
  const byDay = new Map(days.map((d) => [d.day, d]))
  return (
    <div className="card growth-card">
      <div className="growth-head">
        <h3 className="title-sm">골드</h3>
        <span className="muted small">
          이 기간 수입 {formatGold(total)}
          {best && <> · 가장 많이 번 날 {formatGameDate(dateOf(best.day))} ({formatGold(dailyIncome(best))})</>}
        </span>
      </div>
      <div>
        <h4 className="chart-title">보유 골드 <span className="muted">지금 {formatGold(farmer.money)}</span></h4>
        <TimeChart kind="line" from={from} to={to} label="보유 골드" height={160} shared={shared}
          points={days.map((d) => ({ x: d.day, y: d.farmer.money }))} format={(p) => formatGold(p.y)}
          tooltip={(p) => {
            const d = byDay.get(p.x)
            return <>보유 {formatGold(p.y)}{d?.income != null && <><br />수입 {incomeText(d)}</>}</>
          }} />
      </div>
      <div>
        <h4 className="chart-title">하루 수입</h4>
        <TimeChart kind="bar" from={from} to={to} label="하루 수입" height={140} shared={shared} tooltip={null}
          points={known.map((d) => ({ x: d.day, y: dailyIncome(d), days: d.incomeDays }))}
          format={(p) => incomeText(byDay.get(p.x)!)} />
      </div>
      <p className="muted small">
        보유 골드는 그날 마지막으로 기록된 값이에요.
        {known.some((d) => d.incomeDays > 1) && ' 점선과 연한 막대는 기록이 없는 날이 섞인 기간이고, 수입은 하루 평균이에요.'}
      </p>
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

/** Every recorded number by day, latest first. */
function DayTable({ days }: { days: GrowthDay[] }) {
  return (
    <div className="card growth-card growth-table">
      <h3 className="title-sm">날짜별 기록</h3>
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
    </div>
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
