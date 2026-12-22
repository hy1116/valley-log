import { Check, Clover, Fish, Pickaxe, Sparkles, Sprout, Swords, Trees, type LucideIcon } from 'lucide-react'
import type { Skill, Skills } from '../api'
import ProgressBar from './ProgressBar'

/** 1~10레벨에 필요한 총 경험치. */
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

/** 지금 레벨에서 얻은 경험치와 다음 레벨까지 필요한 경험치. */
function levelProgress({ level, experience }: Skill) {
  if (level >= MAX_LEVEL) return null
  const start = level === 0 ? 0 : LEVEL_XP[level - 1]
  const end = LEVEL_XP[level]
  return { done: Math.max(0, Math.min(experience, end) - start), total: end - start, remaining: Math.max(0, end - experience) }
}

/** 마스터리 1~5단계에 필요한 총 경험치(게임의 MasteryTrackerMenu). */
const MASTERY_XP = [10000, 25000, 45000, 70000, 100000]

/** 마스터리 동굴에서 배우는 것. id는 카탈로그의 특별 아이템·능력과 같다. */
const MASTERIES: { id: string; skill: keyof Skills }[] = [
  { id: 'Mastery_Farming', skill: 'farming' },
  { id: 'Mastery_Fishing', skill: 'fishing' },
  { id: 'Mastery_Foraging', skill: 'foraging' },
  { id: 'Mastery_Mining', skill: 'mining' },
  { id: 'Mastery_Combat', skill: 'combat' },
]

/** 다섯 기술이 모두 10레벨이면 기술 레벨 대신 보여 준다. */
function MasteryPanel({ experience, powers }: { experience: number | null | undefined; powers: string[] | null | undefined }) {
  const learned = new Set(powers)
  const count = MASTERIES.filter((m) => learned.has(m.id)).length
  const level = experience == null ? null : MASTERY_XP.filter((xp) => experience >= xp).length
  const toLearn = level == null || !powers ? 0 : level - count
  const start = level ? MASTERY_XP[level - 1] : 0
  const end = level == null ? undefined : MASTERY_XP[level]
  return (
    <div className="card skills">
      <div>
        <h2 className="title-sm">마스터리</h2>
        <p className="muted small">다섯 기술이 모두 10레벨이에요. 이제 얻는 경험치는 마스터리로 쌓여요.</p>
      </div>
      {level != null && experience != null && (
        <div className="skill">
          <span className="skill-name"><Sparkles size={15} /> 단계</span>
          <span className="skill-level">{level} / {MASTERY_XP.length}</span>
          <div className="skill-bar">
            {end != null ? <ProgressBar done={experience - start} total={end - start} /> : <ProgressBar done={1} total={1} />}
          </div>
          <span className="muted small skill-xp">
            {end != null ? `다음 단계까지 ${(end - experience).toLocaleString('ko-KR')} XP` : '최고 단계'}
          </span>
        </div>
      )}
      {powers && (
        <ul className="mastery-grid">
          {MASTERIES.map(({ id, skill }) => {
            const { label, icon: Icon } = SKILLS.find((s) => s.key === skill)!
            const done = learned.has(id)
            return (
              <li key={id} className={`card goal mastery${done ? ' done' : ''}`}>
                <Icon size={22} />
                <span className="bundle-name">{label}</span>
                {done
                  ? <span className="status-pill done"><Check size={12} strokeWidth={3} /> 배움</span>
                  : <span className="muted small">아직</span>}
              </li>
            )
          })}
        </ul>
      )}
      {toLearn > 0 && <p className="small">지금 마스터리 {toLearn}개를 배울 수 있어요. 잉걸불 수액 숲의 마스터리 동굴로 가세요.</p>}
      {level == null && <p className="muted small">마스터리 단계와 경험치는 모드를 최신 버전으로 업데이트하면 보여요.</p>}
    </div>
  )
}

interface Props {
  skills: Skills | null | undefined
  masteryExperience: number | null | undefined
  /** 얻은 특별 아이템과 능력의 id. 모르면 없다. */
  powers: string[] | null | undefined
}

export default function SkillsPanel({ skills, masteryExperience, powers }: Props) {
  if (!skills) {
    return (
      <div className="card skills">
        <h2 className="title-sm">기술 레벨</h2>
        <p className="muted small">모드를 최신 버전으로 업데이트하면 기술 레벨이 표시돼요.</p>
      </div>
    )
  }
  if (MASTERIES.every((m) => skills[m.skill].level >= MAX_LEVEL)) return <MasteryPanel experience={masteryExperience} powers={powers} />
  // 게임에는 행운을 올리는 방법이 없다. 다른 모드 등이 올렸을 때만 보여 준다.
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
