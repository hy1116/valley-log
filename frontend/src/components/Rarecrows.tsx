import { Check } from 'lucide-react'
import { matches, type StatusFilter } from '../filters'
import { bigCraftableImage } from '../itemImages'
import ListImage from './ListImage'

/** 희귀한 허수아비 여덟 가지, 게임이 매긴 번호순. 게임 속 이름은 모두 같다. 얻는 곳과 가격은 게임의 Data/Shops와 Data/MuseumRewards에서 확인했다. */
const RARECROWS: { id: string; source: string }[] = [
  { id: '110', source: '스타듀 밸리 품평회(가을 16일)에서 별 토큰 800개로 교환' },
  { id: '113', source: '영령의 전야제(가을 27일)에서 5,000골드' },
  { id: '126', source: '카지노에서 치 코인 10,000개로 교환' },
  { id: '136', source: '가을·겨울에 떠돌이 상인에게서 가끔 4,000골드, 또는 얼음 축제(겨울 8일)에서 5,000골드' },
  { id: '137', source: '봄꽃 무도회(봄 24일)에서 2,500골드' },
  { id: '138', source: '광산의 드워프 상점에서 2,500골드' },
  { id: '139', source: '박물관에 유물 20개를 기증하면 보상으로 받아요' },
  { id: '140', source: '박물관에 유물과 광물을 합쳐 40개 기증하면 보상으로 받아요' },
]

interface Props {
  /** 모은 허수아비의 id. 모르면 null. */
  found: string[] | null | undefined
  query: string
  status: StatusFilter
  onImage: () => void
}

export default function Rarecrows({ found, query, status, onImage }: Props) {
  const has = new Set(found)
  const rows = RARECROWS
    .map((r, i) => ({ ...r, name: `희귀한 허수아비 ${i + 1}`, done: has.has(r.id) }))
    .filter((r) => matches([r.name, r.source], r.done, query, status))
  if (rows.length === 0) return null
  return (
    <section className="stack">
      <div>
        <h3 className="group-title">
          희귀한 허수아비 <span className="muted">{found ? `${has.size} / ${RARECROWS.length}` : `${RARECROWS.length}종`} · 농장 공용</span>
        </h3>
        <p className="muted small">
          {found && has.size === RARECROWS.length
            ? '모두 모았어요! 더 넓은 밭을 지키는 디럭스 허수아비 제작법이 편지로 와요.'
            : '8종을 모두 모으면 더 넓은 밭을 지키는 디럭스 허수아비 제작법이 편지로 와요. 세워 둔 것과 소지품·상자에 있는 것을 세요.'}
        </p>
        {!found && <p className="muted small">무엇을 모았는지는 모드를 최신 버전으로 업데이트하면 보여요.</p>}
      </div>
      <div className="goal-grid">
        {rows.map((r) => (
          <div key={r.id} className={`card goal${r.done ? ' done' : ''}`}>
            <div className="bundle-head">
              <span className="power-name">
                <ListImage src={bigCraftableImage(r.id)} onLoad={onImage} />
                <span className="bundle-name">{r.name}</span>
              </span>
              {r.done && <span className="status-pill done"><Check size={12} strokeWidth={3} /> 모음</span>}
            </div>
            <p className="muted small">{r.source}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
