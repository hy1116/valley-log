import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, SaveProgress, SeasonId } from '../api'
import { type CalendarEvent, WEEKDAYS, seasonEvents } from '../calendar'
import { SEASON_ORDER, isSeason } from '../crops'
import { SEASONS } from '../format'

const KIND_LABELS: Record<CalendarEvent['kind'], string> = { festival: '축제', birthday: '생일', harvest: '수확', bookseller: '서적상', cart: '여행 상인' }

export default function CalendarSection({ base, catalog, progress }: { base: string; catalog: Catalog; progress: SaveProgress }) {
  const current = isSeason(progress.date.season) ? progress.date.season : 'spring'
  const [season, setSeason] = useState<SeasonId>(current)
  const [picked, setPicked] = useState(progress.date.day)
  const days = seasonEvents(catalog, progress, season)
  const isNow = season === current
  const events = days[picked - 1] ?? []

  const choose = (s: SeasonId) => {
    setSeason(s)
    setPicked(s === current ? progress.date.day : 1)
  }
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">캘린더</h2>
          <span className="muted small">오늘은 {SEASONS[current]} {progress.date.day}일이에요</span>
        </div>
        <p className="muted small">축제와 주민 생일, 여행 상인이 오는 날을 보여 줘요. 이번 계절에는 서적상이 오는 날과 심어 둔 작물의 수확일도 나와요(물을 매일 준다고 보고 계산해요).</p>
        {isNow && progress.booksellerDays == null && <p className="muted small">서적상이 오는 날은 모드를 최신 버전으로 업데이트하면 보여요.</p>}
        {!isNow && <p className="muted small">서적상이 오는 날은 농장마다 달라서, 그 계절이 되면 보여요.</p>}
      </div>
      <div className="segmented" role="group" aria-label="계절">
        {SEASON_ORDER.map((s) => (
          <button key={s} type="button" className={s === season ? 'active' : ''} aria-pressed={s === season} onClick={() => choose(s)}>
            {SEASONS[s]}
          </button>
        ))}
      </div>
      <div className="card calendar">
        {WEEKDAYS.map((w) => <span key={w} className="calendar-weekday muted small">{w}</span>)}
        {days.map((dayEvents, i) => {
          const day = i + 1
          const past = isNow && day < progress.date.day
          const classes = ['calendar-day', past && 'past', isNow && day === progress.date.day && 'today', day === picked && 'picked'].filter(Boolean).join(' ')
          return (
            <button key={day} type="button" className={classes} aria-pressed={day === picked} onClick={() => setPicked(day)}
              aria-label={`${SEASONS[season]} ${day}일${dayEvents.length ? `: ${dayEvents.map((e) => e.label).join(', ')}` : ''}`}>
              <span className="calendar-date">{day}</span>
              <span className="calendar-events">
                {dayEvents.map((e, j) => <span key={j} className={`calendar-event ${e.kind}`}>{e.label}</span>)}
              </span>
            </button>
          )
        })}
      </div>
      <div className="calendar-legend muted small">
        {(Object.keys(KIND_LABELS) as CalendarEvent['kind'][]).map((k) => (
          <span key={k}><span className={`calendar-dot ${k}`} /> {KIND_LABELS[k]}</span>
        ))}
      </div>
      <div className="card stack-sm">
        <h3 className="group-title">
          {SEASONS[season]} {picked}일 ({WEEKDAYS[(picked - 1) % 7]})
          {isNow && picked === progress.date.day && <span className="muted"> 오늘</span>}
          {isNow && picked > progress.date.day && <span className="muted"> {picked - progress.date.day}일 뒤</span>}
        </h3>
        {events.length === 0 ? <p className="muted small">이날은 정해진 일정이 없어요.</p> : (
          <ul className="calendar-list">
            {events.map((e, i) => {
              const loves = e.villagerId ? catalog.details.villagers[e.villagerId]?.loves ?? [] : []
              return (
                <li key={i}>
                  <span className={`calendar-dot ${e.kind}`} />
                  <div>
                    {e.villagerId ? <Link to={`${base}/friends/${encodeURIComponent(e.villagerId)}`}><strong>{e.label}</strong></Link> : <strong>{e.label}</strong>}
                    {e.detail && <span className="muted small"> · {e.detail}</span>}
                    {loves.length > 0 && <p className="muted small">가장 좋아하는 선물: {loves.join(', ')}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
