import { Clover, Fish, Pickaxe, Sprout, Swords, Trees, type LucideIcon } from 'lucide-react'
import type { Skill, Skills } from '../api'
import ProgressBar from './ProgressBar'

/** Total experience needed for levels 1–10. */
const LEVEL_XP = [100, 380, 770, 1300, 2150, 3300, 4800, 6900, 10000, 15000]
const MAX_LEVEL = 10

const SKILLS: { key: keyof Skills; label: string; icon: LucideIcon }[] = [
  { key: 'farming', label: '농사', icon: Sprout },
  { key: 'fishing', label: '낚시', icon: Fish },
  { key: 'foraging', label: '채집', icon: Trees },
  { key: 'mining', label: '채광', icon: Pickaxe },
  { key: 'combat', label: '전투', icon: Swords },
  { key: 'luck', label: '행운', icon: Clover },
]

/** Experience gained within the current level, and needed for the next. */
function levelProgress({ level, experience }: Skill) {
  if (level >= MAX_LEVEL) return null
  const start = level === 0 ? 0 : LEVEL_XP[level - 1]
  const end = LEVEL_XP[level]
  return { done: Math.max(0, Math.min(experience, end) - start), total: end - start, remaining: Math.max(0, end - experience) }
}

export default function SkillsPanel({ skills }: { skills: Skills | null | undefined }) {
  if (!skills) {
    return (
      <div className="card skills">
        <h2 className="title-sm">기술 레벨</h2>
        <p className="muted small">모드를 최신 버전으로 업데이트하면 기술 레벨이 표시돼요.</p>
      </div>
    )
  }
  // The game has no way to raise luck; show it only if something (e.g. another mod) did.
  const shown = SKILLS.filter((s) => s.key !== 'luck' || skills.luck.level > 0)
  return (
    <div className="card skills">
      <h2 className="title-sm">기술 레벨</h2>
      <ul className="skill-list">
        {shown.map(({ key, label, icon: Icon }) => {
          const skill = skills[key]
          const next = levelProgress(skill)
          return (
            <li key={key} className="skill">
              <span className="skill-name"><Icon size={15} /> {label}</span>
              <span className="skill-level">Lv {skill.level}</span>
              <div className="skill-bar">
                {next ? <ProgressBar done={next.done} total={next.total} /> : <ProgressBar done={1} total={1} />}
              </div>
              <span className="muted small skill-xp">
                {next ? `다음 레벨까지 ${next.remaining.toLocaleString('ko-KR')} XP` : '최고 레벨'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
