import { Check, Target, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, Goal, SaveProgress } from '../api'
import { formatGameDate } from '../format'
import { goalStatus } from '../goals'
import type { Goals } from '../useGoals'
import ClaimOwner from './ClaimOwner'
import ListImage, { ImageCredit } from './ListImage'

/** 접지 않고 보여 주는, 최근에 달성한 목표 수. */
const RECENT = 3

interface Props {
  goals: Goals
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}

/** 상세 페이지에서 항목을 목표에 넣고 뺀다. 주인에게만 보이고, 이미 달성한 항목은 새로 넣을 수 없다. */
export function GoalButton({ section, itemId, goals, catalog, progress, farmer }: Props & { section: string; itemId: string }) {
  if (!goals.owner || !goals.all) return null
  const goal = goals.all.find((g) => g.farmerId === farmer.uniqueId && g.section === section && g.itemId === itemId)
  const status = goalStatus(section, itemId, catalog, progress, farmer)
  if (goal?.doneAt) return <span className="owned-note small"><Check size={14} /> 달성한 목표예요</span>
  if (!goal && (!status || status.done)) return null
  return (
    <button type="button" className="btn" disabled={goals.working}
      onClick={() => (goal ? goals.remove(goal.id) : goals.add(farmer.uniqueId, section, itemId))}>
      {goal ? <X size={16} /> : <Target size={16} />} {goal ? '목표에서 빼기' : '목표에 추가'}
    </button>
  )
}

/** 개요에 보여 주는 농부의 목표. 게임에서 달성하면 실시간으로 체크되고, 달성한 날짜와 함께 계속 남는다. */
export function GoalsCard({ base, farmId, goals, catalog, progress, farmer }: Props & { base: string; farmId: string }) {
  const [hasImages, setHasImages] = useState(false)
  if (!goals.all) return null
  const mine = goals.all.filter((g) => g.farmerId === farmer.uniqueId)
  if (mine.length === 0) {
    return goals.owner
      ? <p className="muted small"><Target size={14} className="inline-icon" />물고기나 요리 같은 항목의 상세 페이지에서 &ldquo;목표에 추가&rdquo;를 누르면 여기에 모이고, 달성하면 자동으로 체크돼요.</p>
      : <ClaimOwner farmId={farmId} summary="농장 주인이라면 목표를 정해 보세요" />
  }
  const open = mine.filter((g) => !g.doneAt)
  const done = mine.filter((g) => g.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!))

  const row = (goal: Goal) => {
    const status = goalStatus(goal.section, goal.itemId, catalog, progress, farmer)
    const reached = goal.doneAt != null
    return (
      <li key={goal.id} className={reached ? 'done' : undefined}>
        <span className="goal-check" role="img" aria-label={reached ? '달성' : '아직'}>{reached && <Check size={12} strokeWidth={3} />}</span>
        <Link to={`${base}/${goal.section}/${encodeURIComponent(goal.itemId)}`}>
          {status?.image && <ListImage src={status.image} onLoad={() => setHasImages(true)} />}
          <span className="goal-name">{status ? `${status.name} ${status.action}` : '지금은 확인할 수 없는 목표'}</span>
          <span className="muted small">{goal.doneDate ? `${formatGameDate(goal.doneDate)} 달성` : status?.detail}</span>
        </Link>
        {goals.owner && (
          <button type="button" className="comment-delete" disabled={goals.working} aria-label={`${status?.name ?? '이'} 목표 지우기`}
            title={reached ? '기록 지우기' : '목표에서 빼기'}
            onClick={() => (!reached || window.confirm('달성한 기록을 지울까요? 되돌릴 수 없어요.')) && goals.remove(goal.id)}>
            <X size={14} />
          </button>
        )}
      </li>
    )
  }

  return (
    <section className="card stack-sm">
      <div className="section-title">
        <h2 className="title-sm"><Target size={16} className="inline-icon" />목표</h2>
        <span className="muted small">{done.length} / {mine.length} 달성</span>
      </div>
      {open.length === 0 && <p className="muted small">정한 목표를 모두 달성했어요!</p>}
      <ul className="goal-list">{[...open, ...done.slice(0, RECENT)].map(row)}</ul>
      {done.length > RECENT && (
        <details className="details">
          <summary>예전에 달성한 목표 {done.length - RECENT}개</summary>
          <ul className="goal-list">{done.slice(RECENT).map(row)}</ul>
        </details>
      )}
      {goals.error && <p className="alert error" role="alert">{goals.error}</p>}
      {hasImages && <ImageCredit />}
    </section>
  )
}
