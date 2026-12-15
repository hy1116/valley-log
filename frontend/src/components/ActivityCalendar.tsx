import { DAYS_PER_SEASON, SEASON_ORDER } from '../crops'
import { SEASONS, formatGameDate } from '../format'
import { DAYS_PER_YEAR, dateOf, type GrowthDay } from '../growth'

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']
const LEVELS = 4

interface Props {
  days: GrowthDay[]
  year: number
  value: (day: GrowthDay) => number
  format: (value: number) => string
  /** Day picked, or null. */
  selected: number | null
  onSelect: (day: number) => void
}

/** A year as the game's calendar shows it: four seasons of four weeks, stronger where more happened. */
export default function ActivityCalendar({ days, year, value, format, selected, onSelect }: Props) {
  const byDay = new Map(days.map((d) => [d.day, d]))
  // Quarters of the farm's own days, over all years, so one big sale does not make every other day look empty.
  const values = days.map(value).filter((v) => v > 0).sort((a, b) => a - b)
  const limits = Array.from({ length: LEVELS - 1 }, (_, i) => values[Math.floor((values.length * (i + 1)) / LEVELS)])
  const level = (v: number) => (v <= 0 ? 0 : 1 + limits.filter((limit) => v >= limit).length)

  return (
    <div className="stack-sm">
      <div className="calendar">
        {SEASON_ORDER.map((season, s) => (
          <div key={season}>
            <h4 className="chart-title">{SEASONS[season]}</h4>
            <div className="calendar-grid">
              {WEEKDAYS.map((w) => <span key={w} className="calendar-weekday" aria-hidden>{w}</span>)}
              {Array.from({ length: DAYS_PER_SEASON }, (_, d) => {
                const index = (year - 1) * DAYS_PER_YEAR + s * DAYS_PER_SEASON + d
                const day = byDay.get(index)
                const date = formatGameDate(dateOf(index))
                if (!day) return <span key={index} className="calendar-day none" title={`${date}: 기록 없음`} />
                const text = `${date}: ${format(value(day))}`
                return (
                  <button key={index} type="button" className={`calendar-day level-${level(value(day))}`}
                    title={text} aria-label={text} aria-pressed={selected === index} onClick={() => onSelect(index)} />
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="calendar-legend muted small" aria-hidden>
        <span><span className="calendar-day none" /> 기록 없음</span>
        <span>적음 {Array.from({ length: LEVELS + 1 }, (_, i) => <span key={i} className={`calendar-day level-${i}`} />)} 많음</span>
      </div>
    </div>
  )
}
