import { Check, Download, Gift, Package } from 'lucide-react'
import { Link } from 'react-router'
import { MOD_UPDATE_URL, type Bundle, type BundleItem, type Catalog, type CommunityCenterProgress } from '../api'
import { matches, type StatusFilter } from '../filters'
import Filters from './Filters'
import ProgressBar from './ProgressBar'

/** The game's Korean room names (Strings/Locations CommunityCenter_AreaName_*). */
const ROOM_NAMES: Record<string, string> = {
  Pantry: '식료품 저장실',
  'Crafts Room': '공예실',
  'Fish Tank': '어항',
  'Boiler Room': '보일러실',
  'Bulletin Board': '게시판',
  Vault: '금고',
  'Abandoned Joja Mart': '버려진 조자마트',
}
const BONUS_ROOM = 'Abandoned Joja Mart'

const QUALITY: Record<number, string> = { 1: '은', 2: '금', 4: '이리듐' }

interface Props {
  base: string
  catalog: Catalog
  progress: CommunityCenterProgress | null | undefined
  filter: { query: string; setQuery: (q: string) => void; status: StatusFilter; setStatus: (s: StatusFilter) => void }
}

/** Korean name of a bundle item: the game's translation for vanilla items, else the name the mod sent. */
function itemName(catalog: Catalog, item: BundleItem) {
  if (item.id === '-1') return `${item.count.toLocaleString('ko-KR')}골드`
  return catalog.details.items[item.id] ?? item.name ?? item.id
}

function bundleName(catalog: Catalog, bundle: Bundle) {
  return catalog.details.bundles[bundle.name] ?? bundle.displayName
}

/** Items with a detail page link to it. */
function itemLink(base: string, catalog: Catalog, id: string) {
  if (catalog.details.fish[id]) return `${base}/fish/${id}`
  if (catalog.details.cooking[id]) return `${base}/cooking/${id}`
  if (catalog.details.museum[id]) return `${base}/museum/${id}`
  return null
}

export default function BundlesSection({ base, catalog, progress, filter: f }: Props) {
  if (!progress) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Package size={20} /></span>
        <h2 className="title-sm">마을회관 정보가 없어요</h2>
        <p className="muted">
          Valley Log 모드를 최신 버전으로 업데이트하면 꾸러미 진행 상황이 표시돼요.
          세이브 파일로 가져온 경우 1.6 세이브만 지원해요.
        </p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
      </div>
    )
  }

  const visible = (bundle: Bundle) =>
    matches([bundleName(catalog, bundle), bundle.name, ...bundle.items.map((i) => itemName(catalog, i))], bundle.complete, f.query, f.status)

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">마을회관 꾸러미</h2>
          <span className="muted small">{progress.completed} / {progress.total} 완료</span>
        </div>
        <ProgressBar done={progress.completed} total={progress.total} />
        {progress.joja && (
          <p className="alert warning">조자 회원이라 꾸러미 대신 조자 개발 양식으로 마을회관을 복구해요.</p>
        )}
        <Filters query={f.query} onQuery={f.setQuery} status={f.status} onStatus={f.setStatus} placeholder="꾸러미·아이템 검색" />
      </div>

      {progress.rooms.map((room) => {
        const bundles = room.bundles.filter(visible)
        if (bundles.length === 0) return null
        return (
          <div key={room.id} className="stack-sm">
            <h3 className="group-title">
              {ROOM_NAMES[room.id] ?? room.id}
              <span className="muted">{room.completed} / {room.total}</span>
              {room.id === BONUS_ROOM && <span className="tag">복구 후</span>}
            </h3>
            <div className="bundle-grid">
              {bundles.map((bundle) => <BundleCard key={bundle.index} base={base} catalog={catalog} bundle={bundle} />)}
            </div>
          </div>
        )
      })}
      {progress.rooms.every((room) => room.bundles.filter(visible).length === 0) && (
        <p className="empty">조건에 맞는 꾸러미가 없어요.</p>
      )}
    </section>
  )
}

function BundleCard({ base, catalog, bundle }: { base: string; catalog: Catalog; bundle: Bundle }) {
  // A completed bundle can have more slots marked than it needed.
  const donated = Math.min(bundle.donated, bundle.required)
  const rewardName = bundle.reward?.type === 'O' ? catalog.details.items[bundle.reward.id] : null
  return (
    <div className={`card bundle${bundle.complete ? ' done' : ''}`}>
      <div className="bundle-head">
        <span className="bundle-name">{bundleName(catalog, bundle)}</span>
        {bundle.complete
          ? <span className="status-pill done"><Check size={12} strokeWidth={3} /> 완료</span>
          : <span className="muted small">{donated} / {bundle.required}</span>}
      </div>
      {!bundle.complete && <ProgressBar done={donated} total={bundle.required} />}
      {bundle.required < bundle.items.length && (
        <p className="muted small">{bundle.items.length}개 중 {bundle.required}개만 넣으면 돼요</p>
      )}
      <ul className="bundle-items">
        {bundle.items.map((item, i) => {
          const name = itemName(catalog, item)
          const link = itemLink(base, catalog, item.id)
          const label = (
            <>
              <span className="item-check" aria-label={item.donated ? '기부함' : '아직'}>
                {item.donated && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="bundle-item-name">{name}</span>
              {item.id !== '-1' && item.count > 1 && <span className="muted small">×{item.count}</span>}
              {QUALITY[item.quality] && <span className="tag">{QUALITY[item.quality]} 품질</span>}
            </>
          )
          return (
            <li key={`${item.id}-${i}`} className={item.donated ? 'donated' : ''}>
              {link ? <Link to={link} className="bundle-item">{label}</Link> : <span className="bundle-item">{label}</span>}
            </li>
          )
        })}
      </ul>
      {bundle.reward && (
        <p className="muted small bundle-reward">
          <Gift size={13} /> 보상: {rewardName ?? '아이템'}{bundle.reward.count > 1 ? ` ×${bundle.reward.count}` : ''}
        </p>
      )}
    </div>
  )
}
