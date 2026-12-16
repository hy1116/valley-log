import { Check, Download, ScrollText } from 'lucide-react'
import { MOD_UPDATE_URL, type Quest } from '../api'
import { formatGold } from '../format'
import { KeepFolder } from './ModUpdate'
import ProgressBar from './ProgressBar'

const GROUPS: { title: string; has: (quest: Quest) => boolean }[] = [
  { title: '보상 받기', has: (q) => q.complete },
  { title: '특별 주문', has: (q) => !q.complete && q.kind === 'special' },
  { title: '도움 필요함 요청', has: (q) => !q.complete && q.kind === 'daily' },
  { title: '일반 퀘스트', has: (q) => !q.complete && q.kind !== 'special' && q.kind !== 'daily' },
]

const deadline = (days: number) => (days <= 1 ? '오늘까지' : `${days}일 남음`)

/** 게임 일지에 있는 퀘스트. 글은 게임에서 온 그대로 보여 준다. */
export default function QuestsSection({ quests }: { quests: Quest[] | null | undefined }) {
  if (!quests) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><ScrollText size={20} /></span>
        <h2 className="title-sm">퀘스트 정보가 없어요</h2>
        <p className="muted">Valley Log 모드를 최신 버전으로 업데이트하고 게임을 켜면 표시돼요. 세이브 파일로는 볼 수 없어요.</p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
        <KeepFolder />
      </div>
    )
  }
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">퀘스트</h2>
          <span className="muted small">{quests.length}개</span>
        </div>
      </div>
      {quests.length === 0 && (
        <div className="card empty-state">
          <span className="icon-box"><ScrollText size={20} /></span>
          <h3 className="title-sm">지금 진행 중인 퀘스트가 없어요</h3>
          <p className="muted">게임에서 퀘스트를 받으면 여기에 보여요.</p>
        </div>
      )}
      {GROUPS.map(({ title, has }) => {
        // 기한이 가까운 것부터. 기한이 없으면 일지의 순서대로 뒤에 둔다.
        const items = quests.filter(has).sort((a, b) => (a.daysLeft ?? 1000) - (b.daysLeft ?? 1000))
        return items.length > 0 && (
          <div key={title} className="stack-sm">
            <h3 className="group-title">{title} <span className="muted">{items.length}개</span></h3>
            <ul className="quest-list">
              {items.map((quest, i) => <QuestCard key={`${quest.title}-${i}`} quest={quest} />)}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function QuestCard({ quest }: { quest: Quest }) {
  return (
    <li className="card quest">
      <div className="quest-head">
        <strong>{quest.title}</strong>
        {quest.daysLeft != null && <span className={`tag${quest.daysLeft <= 1 ? ' soon' : ''}`}>{deadline(quest.daysLeft)}</span>}
        {quest.moneyReward != null && <span className="muted small">보상 {formatGold(quest.moneyReward)}</span>}
      </div>
      {quest.complete
        ? <p className="quest-done"><Check size={14} /> 끝냈어요. 게임의 일지에서 보상을 받으세요.</p>
        : quest.objectives.map(({ text, count, total }, i) => (
          <div key={i} className="quest-objective">
            <p>{text}{count != null && total != null && <span className="muted small"> {Math.min(count, total)} / {total}</span>}</p>
            {count != null && total != null && total > 1 && <ProgressBar done={Math.min(count, total)} total={total} />}
          </div>
        ))}
      {quest.description && !quest.complete && <p className="muted small quest-text">{quest.description}</p>}
    </li>
  )
}
