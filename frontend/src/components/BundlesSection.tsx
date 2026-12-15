import { Backpack, Check, Download, Gift, Package } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { MOD_UPDATE_URL, type Bundle, type BundleItem, type Catalog, type CommunityCenterProgress } from '../api'
import { QUALITY, ROOM_NAMES, bundleName } from '../bundles'
import { matches, type StatusFilter } from '../filters'
import { bigCraftableImage, craftingImage, itemImage } from '../itemImages'
import { canFillBundleSlot, type ItemsOwned } from '../owned'
import Filters from './Filters'
import ListImage, { ImageCredit } from './ListImage'
import ProgressBar from './ProgressBar'

const BONUS_ROOM = 'Abandoned Joja Mart'

interface Props {
  base: string
  catalog: Catalog
  progress: CommunityCenterProgress | null | undefined
  filter: { query: string; setQuery: (q: string) => void; status: StatusFilter; setStatus: (s: StatusFilter) => void }
  /** Items in inventories and chests; null when unknown. */
  owned?: ItemsOwned | null
  /** Only bundles with a slot that held items can fill now. */
  ownedOnly?: boolean
  /** Extra filters under the search. */
  toolbar?: ReactNode
}

/** Korean name of a bundle item: the game's translation for vanilla items, else the name the mod sent. */
function itemName(catalog: Catalog, item: BundleItem) {
  if (item.id === '-1') return `${item.count.toLocaleString('ko-KR')}골드`
  return catalog.details.items[item.id] ?? catalog.details.bundleItems[item.id]?.nameKo ?? item.name ?? item.id
}

/** Items with a detail page link to it. */
function itemLink(base: string, catalog: Catalog, id: string) {
  if (catalog.details.fish[id]) return `${base}/fish/${id}`
  if (catalog.details.cooking[id]) return `${base}/cooking/${id}`
  if (catalog.details.museum[id]) return `${base}/museum/${id}`
  if (catalog.details.bundleItems[id]) return `${base}/bundles/${id}`
  return null
}

/** Types: O object, BO big craftable, R ring (also an object); others only come from mods. */
function rewardDetails(catalog: Catalog, { type, id }: NonNullable<Bundle['reward']>) {
  const isObject = type === 'O' || type === 'R'
  const known = catalog.details.bundleRewards[`${isObject ? 'O' : type} ${id}`]
  return {
    name: known?.nameKo ?? (isObject ? catalog.details.items[id] : null) ?? '아이템',
    image: known?.recipe ? craftingImage(known.recipe) : isObject ? itemImage(id) : type === 'BO' ? bigCraftableImage(id) : null,
  }
}

export default function BundlesSection({ base, catalog, progress, filter: f, owned, ownedOnly = false, toolbar }: Props) {
  const [hasImages, setHasImages] = useState(false)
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
    && (!ownedOnly || (!bundle.complete && bundle.items.some((i) => canFillBundleSlot(owned, i))))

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
        {toolbar}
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
              {bundles.map((bundle) => <BundleCard key={bundle.index} base={base} catalog={catalog} bundle={bundle} owned={owned}
                onImage={() => setHasImages(true)} />)}
            </div>
          </div>
        )
      })}
      {progress.rooms.every((room) => room.bundles.filter(visible).length === 0) && (
        <p className="empty">조건에 맞는 꾸러미가 없어요.</p>
      )}
      {hasImages && <ImageCredit />}
    </section>
  )
}

function BundleCard({ base, catalog, bundle, owned, onImage }: {
  base: string
  catalog: Catalog
  bundle: Bundle
  owned?: ItemsOwned | null
  onImage: () => void
}) {
  // A completed bundle can have more slots marked than it needed.
  const donated = Math.min(bundle.donated, bundle.required)
  const fillable = (item: BundleItem) => !bundle.complete && canFillBundleSlot(owned, item)
  const fillableCount = bundle.items.filter(fillable).length
  const reward = bundle.reward && rewardDetails(catalog, bundle.reward)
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
      {fillableCount > 0 && (
        <p className="small owned-note"><Backpack size={13} /> 가지고 있는 걸로 {fillableCount}칸 채울 수 있어요</p>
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
              {/* Negative ids are gold and categories ("any egg"), which have no image. */}
              {!item.id.startsWith('-') && <ListImage src={itemImage(item.id)} onLoad={onImage} />}
              <span className="bundle-item-name">{name}</span>
              {item.id !== '-1' && item.count > 1 && <span className="muted small">×{item.count}</span>}
              {QUALITY[item.quality] && <span className="tag">{QUALITY[item.quality]} 품질</span>}
              {fillable(item) && <span className="tag owned" title="소지품·상자에 있어요">보유</span>}
            </>
          )
          return (
            <li key={`${item.id}-${i}`} className={item.donated ? 'donated' : ''}>
              {link ? <Link to={link} className="bundle-item">{label}</Link> : <span className="bundle-item">{label}</span>}
            </li>
          )
        })}
      </ul>
      {bundle.reward && reward && (
        <p className="muted small bundle-reward">
          <Gift size={13} /> 보상
          {reward.image && <ListImage src={reward.image} onLoad={onImage} />}
          <span>{reward.name}{bundle.reward.count > 1 ? ` ×${bundle.reward.count}` : ''}</span>
        </p>
      )}
    </div>
  )
}
