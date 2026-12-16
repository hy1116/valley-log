import { Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api, type Catalog, type PriceEntry, type SeasonId } from '../api'
import { SEASONS, formatGold, formatSeasons } from '../format'
import { itemImage } from '../itemImages'
import { itemSeasons } from '../seasons'
import { ownedCount, type ItemsOwned } from '../owned'
import ListImage, { ImageCredit } from './ListImage'

/** 은·금·이리듐 품질이 있는 아이템 분류. */
const QUALITY_CATEGORIES = new Set(['채소', '과일', '꽃', '채집물', '물고기', '달걀', '우유', '동물 생산품'])
const QUALITIES: [string, number][] = [['은', 1.25], ['금', 1.5], ['이리듐', 2]]
const PAGE = 60
/** 생성한 목록에는 모든 아이템(800개 이상)이 있고, 손으로 만든 초기 목록에는 출하품과 씨앗만 있다. */
const PARTIAL_BELOW = 400

const SEASON_FILTERS: SeasonId[] = ['spring', 'summer', 'fall', 'winter']

export default function PricesSection({ owned, catalog, currentSeason }: {
  owned: ItemsOwned | null | undefined
  catalog: Catalog | null
  /** 농장의 계절. 필터에 표시한다. */
  currentSeason?: string
}) {
  const [prices, setPrices] = useState<Record<string, PriceEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [buyableOnly, setBuyableOnly] = useState(true)
  const [heldOnly, setHeldOnly] = useState(false)
  const [season, setSeason] = useState<SeasonId | ''>('')
  const [shop, setShop] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [hasImages, setHasImages] = useState(false)
  const seasons = useMemo(() => (catalog ? itemSeasons(catalog) : new Map<string, SeasonId[]>()), [catalog])

  useEffect(() => {
    api.getPrices().then(setPrices, () => setFailed(true))
  }, [])

  /** 판매처와 그곳에서 파는 아이템 수, 많은 순서. */
  const shops = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of Object.values(prices ?? {})) {
      for (const name of new Set(p.shops?.map((s) => s.shop))) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'ko'))
  }, [prices])

  const matches = useMemo(() => {
    if (!prices) return []
    const q = query.trim().toLowerCase()
    return Object.entries(prices)
      .filter(([id, p]) => (!q || p.nameKo.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
        && (!buyableOnly || (p.shops?.length ?? 0) > 0)
        && (!shop || (p.shops?.some((s) => s.shop === shop) ?? false))
        && (!heldOnly || (owned != null && ownedCount(owned, id) > 0))
        && (!season || (seasons.get(id)?.includes(season) ?? false)))
      // 검색어로 시작하는 이름을 먼저, 그다음은 게임의 아이템 id순으로 놓는다. Object.entries가 숫자 id를 작은 것부터,
      // 글자 id(1.6의 "CarrotSeeds" 등)를 그 뒤에 카탈로그 순서대로 주고, 정렬은 같은 것의 순서를 지킨다.
      .sort(([, a], [, b]) => Number(!a.nameKo.startsWith(q)) - Number(!b.nameKo.startsWith(q)))
  }, [prices, query, buyableOnly, shop, heldOnly, owned, season, seasons])

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">아이템 가격</h2>
          {prices && <span className="muted small">{matches.length.toLocaleString('ko-KR')}개</span>}
        </div>
        <label className="search">
          <Search size={16} aria-hidden />
          <input type="search" value={query} placeholder="아이템 검색 (한글·영어)" onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }} />
        </label>
        <div className="now-filter">
          {(['', ...SEASON_FILTERS] as const).map((id) => (
            <button key={id} type="button" className={`chip-toggle${season === id ? ' active' : ''}`} aria-pressed={season === id}
              onClick={() => { setSeason(id); setShown(PAGE) }}>
              {id ? SEASONS[id] : '모든 계절'}{id && id === currentSeason && <span className="chip-note"> · 지금</span>}
            </button>
          ))}
        </div>
        <div className="now-filter">
          <span className="select">
            <select value={shop} aria-label="판매처" onChange={(e) => { setShop(e.target.value); setShown(PAGE) }}>
              <option value="">모든 판매처</option>
              {shops.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
            </select>
          </span>
          <button type="button" className={`chip-toggle${buyableOnly ? ' active' : ''}`} aria-pressed={buyableOnly}
            onClick={() => setBuyableOnly(!buyableOnly)}>살 수 있는 것만</button>
          {owned && (
            <button type="button" className={`chip-toggle${heldOnly ? ' active' : ''}`} aria-pressed={heldOnly}
              onClick={() => setHeldOnly(!heldOnly)}>가지고 있는 것만</button>
          )}
        </div>
        <p className="muted small">
          판매가는 출하 상자·상점에 팔 때의 기본 가격이에요(직업 보너스 제외). 판매처는 그 아이템을 파는 상점이고, 날마다 물건이 바뀌는 상점은 팔 수 있는 목록 기준이에요. 계절은 작물(씨앗 포함)·물고기·채집물을 얻을 수 있는 계절이에요(온실·진저섬 제외).
        </p>
      </div>

      {prices && Object.keys(prices).length < PARTIAL_BELOW && (
        <p className="alert warning small">
          아직 일부 아이템(출하 도감 품목과 씨앗)만 있어요. 게임 데이터로 목록을 만들면 모든 아이템과 판매처가 채워져요.
        </p>
      )}
      {failed && <p className="empty">가격 정보를 불러오지 못했어요.</p>}
      {!prices && !failed && <p className="empty">불러오는 중…</p>}
      {prices && matches.length === 0 && <p className="empty">조건에 맞는 아이템이 없어요.</p>}
      {prices && matches.length > 0 && (
        <ul className="price-list">
          {matches.slice(0, shown).map(([id, p]) => {
            const held = owned ? ownedCount(owned, id) : 0
            return (
              <li key={id} className="price-row">
                <div className="price-name">
                  <ListImage src={itemImage(id)} onLoad={() => setHasImages(true)} />
                  <span className="calc-crop">{p.nameKo}</span>
                  {p.category && <span className="tag">{p.category}</span>}
                  {seasons.has(id) && <span className="muted small">{seasons.get(id)!.length === 4 ? '사계절' : formatSeasons(seasons.get(id))}</span>}
                  <span className="muted small price-english">{p.name}</span>
                  {held > 0 && <span className="owned-note small">보유 {held.toLocaleString('ko-KR')}개</span>}
                </div>
                <div className="price-sell">
                  <span className="label">판매가</span>
                  {p.price == null ? <span className="muted">—</span> : (
                    <span>
                      <strong>{formatGold(p.price)}</strong>
                      {p.category && QUALITY_CATEGORIES.has(p.category) && (
                        <span className="muted small"> · {QUALITIES.map(([label, m]) => `${label} ${formatGold(Math.floor(p.price! * m))}`).join(' · ')}</span>
                      )}
                    </span>
                  )}
                </div>
                <div className="price-shops">
                  <span className="label">판매처</span>
                  {p.shops && p.shops.length > 0 ? (
                    <ul className="chip-list">
                      {p.shops.map((s) => (
                        <li key={`${s.shop}-${s.price}-${s.trade}`} className="tag">
                          {s.shop} {s.trade ? `(${s.trade} ${s.tradeCount ?? 1}개와 교환)` : s.price != null ? formatGold(s.price) : '(가격 변동)'}{s.fromYear && ` · ${s.fromYear}년차부터`}
                        </li>
                      ))}
                    </ul>
                  ) : <span className="muted small">판매처 정보 없음</span>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {prices && matches.length > shown && (
        <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>더 보기 ({(matches.length - shown).toLocaleString('ko-KR')}개 남음)</button>
      )}
      {hasImages && <ImageCredit />}
    </section>
  )
}
