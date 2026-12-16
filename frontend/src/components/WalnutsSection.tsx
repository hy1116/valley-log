import { useState } from 'react'
import { Check, Download, Nut } from 'lucide-react'
import { MOD_UPDATE_URL, type GoldenWalnuts } from '../api'
import { TOTAL_WALNUTS, WALNUT_AREAS, foundAt } from '../walnuts'
import { KeepFolder } from './ModUpdate'
import ProgressBar from './ProgressBar'

/** 키 선생의 호두 방이 열리는, 찾은 호두 수. */
const QI_ROOM = 100

export default function WalnutsSection({ walnuts }: { walnuts: GoldenWalnuts | null | undefined }) {
  const [onlyMissing, setOnlyMissing] = useState(false)
  if (!walnuts) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Nut size={20} /></span>
        <h2 className="title-sm">황금 호두 정보가 없어요</h2>
        <p className="muted">Valley Log 모드를 최신 버전으로 업데이트하면 표시돼요. 세이브 파일을 다시 올려도 돼요.</p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
        <KeepFolder />
      </div>
    )
  }
  const found = Math.min(walnuts.found, TOTAL_WALNUTS)
  const complete = found >= TOTAL_WALNUTS
  const areas = WALNUT_AREAS.map((area) => {
    const spots = area.spots.map((s) => ({ ...s, got: foundAt(s, walnuts) }))
    return {
      title: area.title,
      got: spots.reduce((sum, s) => sum + (s.got ?? 0), 0),
      total: spots.reduce((sum, s) => sum + s.count, 0),
      known: spots.every((s) => s.got != null),
      spots: onlyMissing ? spots.filter((s) => (s.got ?? 0) < s.count) : spots,
    }
  })
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">황금 호두</h2>
          <span className="muted small">{walnuts.found} / {TOTAL_WALNUTS} 찾음 · 농장 공용</span>
        </div>
        <ProgressBar done={found} total={TOTAL_WALNUTS} />
      </div>
      <div className="stat-grid">
        <div className="card stat">
          <span className="stat-label">남은 호두</span>
          <span className="stat-value">{Math.max(0, TOTAL_WALNUTS - walnuts.found)}개</span>
        </div>
        <div className="card stat">
          <span className="stat-label">쓰지 않은 호두</span>
          <span className="stat-value">{walnuts.held}개</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Qi의 호두 방</span>
          <span className="stat-value">{walnuts.found >= QI_ROOM ? '열림' : `${QI_ROOM - walnuts.found}개 더`}</span>
        </div>
      </div>
      {!walnuts.collected && !complete && (
        <div className="card mod-update">
          <div className="mod-update-text">
            <strong>한 번씩 얻는 호두는 아직 찾았는지 알 수 없어요</strong>
            <span className="muted small">Valley Log 모드를 최신 버전으로 업데이트하거나 세이브 파일을 다시 올리면 자리마다 표시돼요.</span>
            <KeepFolder />
          </div>
          <a className="btn" href={MOD_UPDATE_URL} download><Download size={16} /> 업데이트 받기</a>
        </div>
      )}
      {!complete && (
        <div>
          <button type="button" className={`chip-toggle${onlyMissing ? ' active' : ''}`} aria-pressed={onlyMissing}
            onClick={() => setOnlyMissing(!onlyMissing)}>남은 호두만 보기</button>
        </div>
      )}
      {areas.filter((area) => area.spots.length > 0).map((area) => (
        <section key={area.title} className="stack">
          <h3 className="group-title">{area.title} <span className="muted">{area.known ? `${area.got} / ${area.total}` : `${area.total}개`}</span></h3>
          <div className="goal-grid">
            {area.spots.map((s) => {
              const done = s.got === s.count
              return (
                <div key={s.key} className={`card goal${done ? ' done' : ''}`}>
                  <div className="bundle-head">
                    <span className="bundle-name">{s.label}</span>
                    {done ? <span className="status-pill done"><Check size={12} strokeWidth={3} /> 찾음</span>
                      : <span className="muted small">{s.limited && s.count > 1 ? `${s.got} / ${s.count}` : `${s.count}개`}</span>}
                  </div>
                  {s.limited && s.count > 1 && !done && <ProgressBar done={s.got ?? 0} total={s.count} />}
                  <p className="muted small">{s.hint}</p>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </section>
  )
}
