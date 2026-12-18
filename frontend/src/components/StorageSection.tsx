import { Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api, type ItemStorage, type PriceEntry } from '../api'
import { formatGold } from '../format'
import { itemImage } from '../itemImages'
import { ownedCount, type ItemsOwned } from '../owned'
import { places as toPlaces } from '../storages'
import ListImage, { ImageCredit } from './ListImage'

const OTHER = '기타'
const FROM_MOD = '모드 아이템'
/** itemsOwned의 자리 순서. */
const QUALITIES = ['일반', '은', '금', '이리듐']
const count = (n: number) => n.toLocaleString('ko-KR')

/** 이름을 받지 않은 아이템은 id로 영어 이름을 만든다. 예: "FlashShifter.StardewValleyExpandedCP_Fir_Wax" → "Fir Wax". */
function nameFromId(id: string) {
  if (/^\d+$/.test(id)) return `아이템 ${id}`
  return id.replace(/^[^_]*\.[^_]*_/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
}

interface Props {
  owned: ItemsOwned
  /** 다른 모드 아이템의 게임 속 이름. 1.12.0까지의 모드는 보내지 않는다. */
  names?: Record<string, string> | null
  /** 넣어 둔 곳마다 나눠 센 것. 1.12.0까지의 모드는 보내지 않는다. */
  storages?: ItemStorage[] | null
}

/** 소지품, 상자, 냉장고에 있는 아이템. 새 모드면 넣어 둔 곳을 골라 그 안만 볼 수 있다. */
export default function StorageSection({ owned, names, storages }: Props) {
  const [prices, setPrices] = useState<Record<string, PriceEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<'count' | 'name' | 'price'>('count')
  const [placeIndex, setPlaceIndex] = useState('')
  const [hasImages, setHasImages] = useState(false)

  useEffect(() => {
    api.getPrices().then(setPrices, () => setFailed(true))
  }, [])

  const places = useMemo(() => toPlaces(storages ?? []), [storages])
  // 고른 곳이 사라지면(상자를 치웠으면) 모든 곳을 보여 준다.
  const place = placeIndex === '' ? undefined : places[Number(placeIndex)]
  const placeItems = place?.storage.items

  const items = useMemo(() => (prices ? Object.keys(placeItems ?? owned) : []).map((id) => {
    const info = prices?.[id]
    const english = info?.name ?? names?.[id] ?? nameFromId(id)
    return {
      id, english, name: info?.nameKo ?? names?.[id] ?? english, price: info?.price ?? 0,
      total: placeItems ? placeItems[id] : ownedCount(owned, id), qualities: placeItems ? null : owned[id],
      // 다른 모드가 추가한 아이템의 id에는 모드 이름이 점과 함께 들어 있다.
      category: info?.category ?? (!info && id.includes('.') ? FROM_MOD : OTHER),
    }
  }).filter((item) => item.total > 0), [owned, prices, names, placeItems])
  const hasModItems = items.some((item) => item.category === FROM_MOD)
  const unnamedModItems = items.some((item) => item.category === FROM_MOD && !names?.[item.id])

  /** 모든 곳을 볼 때 아이템마다 어디에 많이 있는지. */
  const whereIs = (id: string) => {
    const found = places.filter((p) => p.storage.items[id] > 0).sort((a, b) => b.storage.items[id] - a.storage.items[id])
    if (found.length === 0) return null
    const shown = found.slice(0, 2).map((p) => `${p.label} ${count(p.storage.items[id])}`).join(' · ')
    return found.length > 2 ? `${shown} 외 ${found.length - 2}곳` : shown
  }

  const kinds = new Map<string, number>()
  for (const item of items) kinds.set(item.category, (kinds.get(item.category) ?? 0) + 1)
  const categories = [...kinds].sort(([a, x], [b, y]) => Number(a === OTHER) - Number(b === OTHER) || y - x || a.localeCompare(b, 'ko'))

  const q = query.trim().toLowerCase()
  // 마지막 아이템을 써서 고른 종류가 사라지면 전체를 보여 준다.
  const chosen = kinds.has(category) ? category : ''
  const shown = items
    .filter((item) => (!chosen || item.category === chosen)
      && (!q || item.name.toLowerCase().includes(q) || item.english.toLowerCase().includes(q)))
    .sort((a, b) => (sort === 'count' ? b.total - a.total : sort === 'price' ? b.price - a.price : 0)
      || a.name.localeCompare(b.name, 'ko'))

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">보관함</h2>
          {prices && <span className="muted small">{count(items.length)}종 · {count(items.reduce((sum, item) => sum + item.total, 0))}개</span>}
        </div>
        <p className="muted small">
          소지품과 상자, 냉장고에 있는 아이템을 모두 합친 목록이에요. 도구, 무기, 가구, 제작 기계는 나오지 않아요.
          {storages ? ' 상자를 고르면 그 안에 든 것만 보여요.' : ' 모드를 업데이트하면 어느 상자에 있는지도 볼 수 있어요.'}
        </p>
        <div className="filters">
          {places.length > 0 && (
            <span className="select">
              <select value={place ? placeIndex : ''} aria-label="넣어 둔 곳" onChange={(e) => setPlaceIndex(e.target.value)}>
                <option value="">모든 곳</option>
                {places.map((p, i) => <option key={i} value={i}>{p.label} ({Object.keys(p.storage.items).length})</option>)}
              </select>
            </span>
          )}
          <label className="search">
            <Search size={16} aria-hidden />
            <input type="search" value={query} placeholder="아이템 검색 (한글·영어)" onChange={(e) => setQuery(e.target.value)} />
          </label>
          <span className="select">
            <select value={chosen} aria-label="종류" onChange={(e) => setCategory(e.target.value)}>
              <option value="">모든 종류</option>
              {categories.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
            </select>
          </span>
          <span className="select">
            <select value={sort} aria-label="정렬" onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="count">많은 순</option>
              <option value="name">이름순</option>
              <option value="price">비싼 순</option>
            </select>
          </span>
        </div>
      </div>

      {failed && <p className="empty">아이템 정보를 불러오지 못했어요. 잠시 뒤에 새로고침해 주세요.</p>}
      {!prices && !failed && <p className="empty">불러오는 중…</p>}
      {prices && shown.length === 0 && <p className="empty">{items.length === 0 ? '가지고 있는 아이템이 없어요.' : '조건에 맞는 아이템이 없어요.'}</p>}
      {shown.length > 0 && (
        <ul className="storage-list">
          {shown.map(({ id, name, price, total, qualities }) => {
            const starred = qualities?.slice(1).some((n) => n > 0)
            const where = place ? null : whereIs(id)
            return (
              <li key={id} className="storage-item">
                <ListImage src={itemImage(id)} onLoad={() => setHasImages(true)} />
                <span className="storage-text">
                  <span className="storage-name">{name}</span>
                  {starred && qualities
                    ? <span className="muted small">{QUALITIES.flatMap((label, i) => (qualities[i] > 0 ? [`${label} ${count(qualities[i])}`] : [])).join(' · ')}</span>
                    : price > 0 && <span className="muted small">개당 {formatGold(price)}</span>}
                  {where && <span className="muted small storage-where">{where}</span>}
                </span>
                <strong className="storage-count">{count(total)}개</strong>
              </li>
            )
          })}
        </ul>
      )}
      {hasModItems && (
        <p className="muted small">
          {unnamedModItems ? '다른 모드가 추가한 아이템은 이미지 없이 영어 이름으로 보여요.' : '다른 모드가 추가한 아이템은 이미지 없이 보여요.'}
        </p>
      )}
      {hasImages && <ImageCredit />}
    </section>
  )
}
