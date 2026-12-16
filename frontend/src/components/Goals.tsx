import { Check, Target, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Catalog, FarmerProgress, Goal, SaveProgress } from '../api'
import { formatGameDate } from '../format'
import { goalStatus } from '../goals'
import { SECTIONS, type Section } from '../sections'
import type { Goals } from '../useGoals'
import ListImage, { ImageCredit } from './ListImage'
import ProgressBar from './ProgressBar'

/** 접지 않고 보여 주는, 최근에 달성한 목표 수. */
const RECENT = 3
/** 상세 페이지에서 목표를 정할 수 있는 탭. 서버의 FarmGoals와 같다. */
const GOAL_SECTIONS: Section[] = ['fish', 'cooking', 'crafting', 'shipping', 'museum', 'bundles', 'friends']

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

function GoalRow({ goal, base, goals, catalog, progress, farmer, onImage }: Props & { goal: Goal; base: string; onImage: () => void }) {
  const status = goalStatus(goal.section, goal.itemId, catalog, progress, farmer)
  const reached = goal.doneAt != null
  return (
    <li className={reached ? 'done' : undefined}>
      <span className="goal-check" role="img" aria-label={reached ? '달성' : '아직'}>{reached && <Check size={12} strokeWidth={3} />}</span>
      <Link to={`${base}/${goal.section}/${encodeURIComponent(goal.itemId)}`}>
        {status?.image && <ListImage src={status.image} onLoad={onImage} />}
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

/** 농부의 목표를 진행 중인 것과, 최근에 달성한 순서로 나눈다. */
function goalsOf(all: Goal[], farmer: FarmerProgress) {
  const mine = all.filter((g) => g.farmerId === farmer.uniqueId)
  return {
    mine,
    open: mine.filter((g) => !g.doneAt),
    done: mine.filter((g) => g.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!)),
  }
}

/** 목표 탭. 농부의 목표를 모두 보여 주고, 목표를 정하는 방법을 알려 준다. */
export function GoalsSection({ base, goals, catalog, progress, farmer }: Props & { base: string }) {
  const [hasImages, setHasImages] = useState(false)
  if (!goals.all) return <p className="empty">목표를 불러오는 중이에요. 계속 이 화면이면 새로고침해 주세요.</p>
  const { mine, open, done } = goalsOf(goals.all, farmer)
  const list = (items: Goal[]) => (
    <ul className="card goal-list">
      {items.map((goal) => (
        <GoalRow key={goal.id} goal={goal} base={base} goals={goals} catalog={catalog} progress={progress} farmer={farmer} onImage={() => setHasImages(true)} />
      ))}
    </ul>
  )
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">목표</h2>
          {mine.length > 0 && <span className="muted small">{done.length} / {mine.length} 달성</span>}
        </div>
        {mine.length > 0 && <ProgressBar done={done.length} total={mine.length} />}
      </div>
      {goals.error && <p className="alert error" role="alert">{goals.error}</p>}
      {mine.length === 0 && (
        <div className="card empty-state">
          <span className="icon-box"><Target size={20} /></span>
          <h3 className="title-sm">아직 정한 목표가 없어요</h3>
          {!goals.owner && <p className="muted">농장 주인이 목표를 정하면 여기에 보여요.</p>}
        </div>
      )}
      {mine.length > 0 && (
        <>
          <h3 className="group-title">진행 중 <span className="muted">{open.length}개</span></h3>
          {open.length > 0 ? list(open) : <p className="muted small">정한 목표를 모두 달성했어요!</p>}
        </>
      )}
      {done.length > 0 && (
        <>
          <h3 className="group-title">달성 <span className="muted">{done.length}개</span></h3>
          {list(done)}
        </>
      )}
      <h3 className="group-title">목표 정하는 방법</h3>
      {goals.owner ? (
        <>
          <p className="muted small">아래에서 하나를 골라 항목을 누르고, 상세 페이지에서 &ldquo;목표에 추가&rdquo;를 누르세요. 게임에서 달성하면 자동으로 체크되고 날짜가 남아요.</p>
          <div className="filters">
            {SECTIONS.filter((s) => GOAL_SECTIONS.includes(s.id)).map(({ id, label, icon: Icon, path }) => (
              <Link key={id} to={base + path} className="btn"><Icon size={16} /> {label}</Link>
            ))}
          </div>
        </>
      ) : (
        <p className="muted small">농장 주인만 목표를 정할 수 있어요. 내 농장이라면 게임에서 F8을 눌러 대시보드를 열어 주세요. 그 브라우저에서는 목표를 정할 수 있어요.</p>
      )}
      {hasImages && <ImageCredit />}
    </section>
  )
}

/** 개요에 보여 주는 농부의 목표. 게임에서 달성하면 실시간으로 체크되고, 달성한 날짜와 함께 계속 남는다. */
export function GoalsCard({ base, goals, catalog, progress, farmer }: Props & { base: string }) {
  const [hasImages, setHasImages] = useState(false)
  if (!goals.all) return null
  const { mine, open, done } = goalsOf(goals.all, farmer)
  if (mine.length === 0) {
    return goals.owner
      ? <p className="muted small"><Target size={14} className="inline-icon" />물고기나 요리 같은 항목의 상세 페이지에서 &ldquo;목표에 추가&rdquo;를 누르면 여기에 모이고, 달성하면 자동으로 체크돼요.</p>
      : null
  }

  const row = (goal: Goal) => (
    <GoalRow key={goal.id} goal={goal} base={base} goals={goals} catalog={catalog} progress={progress} farmer={farmer} onImage={() => setHasImages(true)} />
  )

  return (
    <section className="card stack-sm">
      <div className="section-title">
        <h2 className="title-sm"><Target size={16} className="inline-icon" /><Link to={`${base}/goals`}>목표</Link></h2>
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
