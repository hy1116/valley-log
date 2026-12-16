import { Check, Target, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, SaveProgress } from '../api'
import { changeGoals, goalStatus, goalsKey, loadGoals, sameGoal, type Goal } from '../goals'
import ListImage, { ImageCredit } from './ListImage'

interface Props {
  farmId: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}

/** 상세 페이지에서 항목을 목표에 넣고 뺀다. 이미 달성한 항목은 새로 넣을 수 없다. 항목과 농부마다 key를 준다. */
export function GoalButton({ goal, farmId, catalog, progress, farmer }: Props & { goal: Goal }) {
  const key = goalsKey(farmId, farmer)
  const [added, setAdded] = useState(() => loadGoals(key).some((g) => sameGoal(g, goal)))
  const status = goalStatus(goal, catalog, progress, farmer)
  if (!added && (!status || status.done)) return null
  const toggle = () => {
    changeGoals(key, (goals) => {
      const others = goals.filter((g) => !sameGoal(g, goal))
      return added ? others : [...others, goal]
    })
    setAdded(!added)
  }
  return (
    <button type="button" className="btn" onClick={toggle}>
      {added ? <X size={16} /> : <Target size={16} />} {added ? '목표에서 빼기' : '목표에 추가'}
    </button>
  )
}

/** 개요에 보여 주는 내 목표. 게임에서 달성하면 실시간으로 체크된다. 농부마다 key를 준다. */
export function GoalsCard({ base, farmId, catalog, progress, farmer }: Props & { base: string }) {
  const key = goalsKey(farmId, farmer)
  const [goals, setGoals] = useState(() => loadGoals(key))
  const [hasImages, setHasImages] = useState(false)
  if (goals.length === 0) {
    return <p className="muted small"><Target size={14} className="inline-icon" />물고기나 요리 같은 항목의 상세 페이지에서 "목표에 추가"를 누르면 여기에 모이고, 달성하면 자동으로 체크돼요.</p>
  }
  const rows = goals.map((goal) => ({ goal, status: goalStatus(goal, catalog, progress, farmer) }))
  const done = rows.filter((r) => r.status?.done)
  const remove = (gone: Goal[]) => setGoals(changeGoals(key, (all) => all.filter((g) => !gone.some((x) => sameGoal(x, g)))))
  return (
    <section className="card stack-sm">
      <div className="section-title">
        <h2 className="title-sm"><Target size={16} className="inline-icon" />내 목표 <span className="muted small">{done.length} / {goals.length} 달성</span></h2>
        {done.length > 0 && (
          <button type="button" className="text-button small" onClick={() => remove(done.map((r) => r.goal))}>달성한 목표 정리</button>
        )}
      </div>
      <ul className="goal-list">
        {/* 남은 목표를 먼저 보여 준다. */}
        {[...rows.filter((r) => !r.status?.done), ...done].map(({ goal, status }) => (
          <li key={`${goal.section}/${goal.id}`} className={status?.done ? 'done' : undefined}>
            <span className="goal-check" role="img" aria-label={status?.done ? '달성' : '아직'}>{status?.done && <Check size={12} strokeWidth={3} />}</span>
            <Link to={`${base}/${goal.section}/${encodeURIComponent(goal.id)}`}>
              {status?.image && <ListImage src={status.image} onLoad={() => setHasImages(true)} />}
              <span className="goal-name">{status ? `${status.name} ${status.action}` : '지금은 확인할 수 없는 목표'}</span>
              {status?.detail && <span className="muted small">{status.detail}</span>}
            </Link>
            <button type="button" className="comment-delete" aria-label={`${status?.name ?? '이'} 목표 빼기`} title="목표에서 빼기" onClick={() => remove([goal])}>
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">목표는 이 브라우저에만 저장돼요.</p>
      {hasImages && <ImageCredit />}
    </section>
  )
}
