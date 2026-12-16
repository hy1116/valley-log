import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { DAYS_PER_SEASON } from '../crops'
import { SEASONS, formatGameDate } from '../format'
import { compactNumber, dateOf } from '../growth'

export interface ChartPoint {
  /** Day, as the server counts them. */
  x: number
  y: number
  /** Bars: days the value covers, when the following days have no record. */
  days?: number
}

interface Props {
  kind: 'line' | 'bar'
  points: ChartPoint[]
  /** Days shown, both included. */
  from: number
  to: number
  /** What the chart shows, for screen readers. */
  label: string
  /** The value in the tooltip. */
  format: (point: ChartPoint) => string
  /** The tooltip's content instead of the value; null for no tooltip. */
  tooltip?: ((point: ChartPoint) => ReactNode) | null
  /** The day pointed at, when charts above each other share it. */
  shared?: { day: number | null; onChange: (day: number | null) => void }
  /** Top of the scale; rounded up from the data when left out. */
  max?: number
  height?: number
}

const MARGIN = { top: 20, right: 10, bottom: 8, left: 48 }

/** Rounds up to 1, 2, 4, 5 or 10 times a power of ten, at least 2 so the middle tick is whole. */
function niceMax(value: number) {
  if (value <= 2) return 2
  const power = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 4, 6, 8, 10].map((step) => step * power).find((step) => step >= value) ?? value
}

/** A line or columns over in-game days, with the seasons behind them. */
export default function TimeChart({ kind, points: all, from, to, label, format, tooltip = format, shared, max, height = 200 }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [ownDay, setOwnDay] = useState<number | null>(null)
  const day = shared ? shared.day : ownDay
  const setDay = shared ? shared.onChange : setOwnDay

  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const lastDay = (p: ChartPoint) => p.x + (p.days ?? 1) - 1
  const points = all.filter((p) => p.x <= to && lastDay(p) >= from)
  const active = day == null ? -1 : points.findIndex((p) => p.x <= day && day <= lastDay(p))
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const plotHeight = height - MARGIN.top - MARGIN.bottom
  const slot = plotWidth / (to - from + 1)
  const top = max ?? niceMax(Math.max(0, ...points.map((p) => p.y)))
  const left = (day: number) => MARGIN.left + (day - from) * slot
  const spanOf = (p: ChartPoint) => [left(Math.max(from, p.x)), left(Math.min(to, lastDay(p)) + 1)]
  const center = (p: ChartPoint) => (spanOf(p)[0] + spanOf(p)[1]) / 2
  const y = (value: number) => MARGIN.top + plotHeight * (1 - Math.min(value, top) / top)

  const seasons = []
  for (let start = Math.floor(from / DAYS_PER_SEASON) * DAYS_PER_SEASON; start <= to; start += DAYS_PER_SEASON) {
    const a = left(Math.max(start, from))
    const b = left(Math.min(start + DAYS_PER_SEASON - 1, to) + 1)
    const { year, season } = dateOf(start)
    const name = b - a > 68 ? `${year}년차 ${SEASONS[season]}` : b - a > 30 ? SEASONS[season] : ''
    seasons.push({ start, a, b, name })
  }

  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => {
      if (Math.abs(center(p) - x) < Math.abs(center(points[best]) - x)) best = i
    })
    setDay(points[best].x)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setDay(null)
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step === 0 || points.length === 0) return
    event.preventDefault()
    const next = active < 0 ? points.length - 1 : Math.max(0, Math.min(points.length - 1, active + step))
    setDay(points[next].x)
  }

  const current = active < 0 ? undefined : points[active]
  const last = points[points.length - 1]
  const dateLabel = (p: ChartPoint) => {
    const start = formatGameDate(dateOf(p.x))
    if (lastDay(p) === p.x) return start
    const end = dateOf(lastDay(p))
    return `${start} ~ ${SEASONS[end.season]} ${end.day}일`
  }

  return (
    <div className="chart" ref={box}>
      {width > 0 && (
        <svg width={width} height={height} role="img" tabIndex={0}
          aria-label={`${label}${last ? `. 마지막 값: ${dateLabel(last)} ${format(last)}` : ''}`}
          onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setDay(null)}
          onKeyDown={onKeyDown} onBlur={() => setDay(null)}>
          {seasons.map((s) => (
            <g key={s.start}>
              {(s.start / DAYS_PER_SEASON) % 2 === 1 && <rect className="chart-band" x={s.a} y={MARGIN.top} width={s.b - s.a} height={plotHeight} />}
              {s.name && <text className="chart-text" x={s.a + 4} y={12}>{s.name}</text>}
            </g>
          ))}
          {[0, top / 2, top].map((tick) => (
            <g key={tick}>
              <line className="chart-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
              <text className="chart-text" x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">{compactNumber(tick)}</text>
            </g>
          ))}

          {kind === 'bar' && points.map((p, i) => {
            const [a, b] = spanOf(p)
            const average = lastDay(p) > p.x
            // A value for several days is as wide as they are; a single day stays slim.
            const w = Math.max(1, average ? b - a - 2 : Math.min(24, b - a > 5 ? b - a - 2 : (b - a) * 0.8))
            const h = y(0) - y(p.y)
            const r = Math.min(4, w / 2, h)
            return h > 0 && (
              <path key={p.x} className={`chart-bar${average ? ' average' : ''}${i === active ? ' active' : ''}`}
                d={`M${center(p) - w / 2},${y(0)}v${r - h}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
            )
          })}

          {kind === 'line' && points.slice(1).map((p, i) => (
            <line key={p.x} className={`chart-line${p.x - points[i].x > 1 ? ' gap' : ''}`}
              x1={center(points[i])} y1={y(points[i].y)} x2={center(p)} y2={y(p.y)} />
          ))}
          {kind === 'line' && last && <circle className="chart-dot" cx={center(last)} cy={y(last.y)} r={4} />}

          {current && kind === 'line' && (
            <>
              <line className="chart-crosshair" x1={center(current)} x2={center(current)} y1={MARGIN.top} y2={y(0)} />
              <circle className="chart-dot" cx={center(current)} cy={y(current.y)} r={5} />
            </>
          )}
        </svg>
      )}
      {current && tooltip && (
        <div className="chart-tooltip" role="status"
          style={center(current) > width / 2 ? { right: width - center(current) + 10 } : { left: center(current) + 10 }}>
          <strong>{tooltip(current)}</strong>
          <span className="muted">{dateLabel(current)}</span>
        </div>
      )}
    </div>
  )
}
