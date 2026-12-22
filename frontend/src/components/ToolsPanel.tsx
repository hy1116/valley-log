import { Axe, Droplets, Gem, Hammer, Pickaxe, Shovel, Trash, type LucideIcon } from 'lucide-react'
import type { ToolKind, Tools } from '../api'
import ProgressBar from './ProgressBar'

/** 업그레이드 단계 이름. 0 기본, 1 구리, 2 강철, 3 금, 4 이리듐. */
const LEVELS = ['기본', '구리', '강철', '황금', '이리듐']
const MAX_LEVEL = 4

/** 클린트의 업그레이드 비용(게임의 Data/Tools와 ShopBuilder). 단계마다 그 단계의 주괴 5개가 든다. */
const UPGRADE_GOLD = [0, 2000, 5000, 10000, 25000]
const BARS = ['', '334', '335', '336', '337']
const BAR_NAMES = ['', '구리 주괴', '철 주괴', '금 주괴', '이리듐 주괴']
const BARS_PER_UPGRADE = 5

const TOOLS: { key: ToolKind; label: string; icon: LucideIcon; first: number }[] = [
  { key: 'hoe', label: '호미', icon: Shovel, first: 0 },
  { key: 'pickaxe', label: '곡괭이', icon: Pickaxe, first: 0 },
  { key: 'axe', label: '도끼', icon: Axe, first: 0 },
  { key: 'wateringCan', label: '물뿌리개', icon: Droplets, first: 0 },
  { key: 'trashCan', label: '쓰레기통', icon: Trash, first: 0 },
  // 선광 냄비는 처음부터 구리다.
  { key: 'pan', label: '선광 냄비', icon: Gem, first: 1 },
]

const LABELS = Object.fromEntries(TOOLS.map((t) => [t.key, t.label])) as Record<ToolKind, string>

/** 가진 주괴 수(모든 품질). */
function barsOwned(owned: Record<string, number[]> | null | undefined, id: string) {
  return owned?.[id]?.reduce((a, b) => a + b, 0) ?? 0
}

function NextUpgrade({ tool, level, owned }: { tool: ToolKind; level: number; owned: Record<string, number[]> | null | undefined }) {
  if (level >= MAX_LEVEL) return <>최고 단계</>
  const next = level + 1
  const have = owned ? barsOwned(owned, BARS[next]) : null
  // 쓰레기통 비용은 게임 데이터로 확인하지 못해서 주괴만 보여 준다.
  const gold = tool === 'trashCan' ? '' : `${UPGRADE_GOLD[next].toLocaleString('ko-KR')}골드 + `
  return (
    <>
      다음 {LEVELS[next]}: {gold}{BAR_NAMES[next]} {BARS_PER_UPGRADE}개
      {have != null && <span className={have >= BARS_PER_UPGRADE ? 'tool-ready' : undefined}> (가진 것 {have.toLocaleString('ko-KR')}개)</span>}
    </>
  )
}

/** 클린트에게 맡긴 도구가 있으면 그 이야기. 찾으러 가는 날을 놓치지 않게 개요에도 보인다. */
export function Upgrading({ upgrading }: { upgrading: NonNullable<Tools['upgrading']> }) {
  const name = `${LEVELS[upgrading.level] ?? ''} ${LABELS[upgrading.tool]}`.trim()
  return (
    <p className="tool-upgrading small">
      <Hammer size={14} />
      {upgrading.daysLeft === 0
        ? <span><strong>{name}</strong> 완성! 대장간에 가서 클린트에게 받아 오세요.</span>
        : <span>클린트에게 맡긴 <strong>{name}</strong>: {upgrading.daysLeft}일 뒤에 받을 수 있어요.</span>}
    </p>
  )
}

export default function ToolsPanel({ tools, owned }: { tools: Tools | null | undefined; owned: Record<string, number[]> | null | undefined }) {
  if (!tools) {
    return (
      <div className="card skills">
        <h2 className="title-sm">도구 업그레이드</h2>
        <p className="muted small">모드를 최신 버전으로 업데이트하면 도구 업그레이드 단계가 표시돼요.</p>
      </div>
    )
  }
  const upgrading = tools.upgrading
  // 선광 냄비는 얻기 전에는 줄을 보이지 않는다.
  const shown = TOOLS.filter((t) => t.key !== 'pan' || tools.pan != null || upgrading?.tool === 'pan')
  return (
    <div className="card skills">
      <h2 className="title-sm">도구 업그레이드</h2>
      {upgrading && <Upgrading upgrading={upgrading} />}
      <ul className="skill-list">
        {shown.map(({ key, label, icon: Icon, first }) => {
          const atClint = upgrading?.tool === key
          // 클린트에게 맡긴 도구는 소지품에 없다. 끝나면 될 단계보다 하나 아래다.
          const level = atClint ? upgrading.level - 1 : tools[key]
          return (
            <li key={key} className="skill tool">
              <span className="skill-name"><Icon size={15} /> {label}</span>
              <span className="skill-level">{level == null ? '–' : LEVELS[level] ?? `${level}단계`}</span>
              <div className="skill-bar">
                <ProgressBar done={level == null ? 0 : Math.min(level, MAX_LEVEL) - first} total={MAX_LEVEL - first} />
              </div>
              <span className="muted small skill-xp">
                {atClint ? '클린트에게 맡겼어요'
                  : level == null ? '소지품에 없어요'
                    : <NextUpgrade tool={key} level={level} owned={owned} />}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
