import { Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api, type PriceEntry } from '../api'
import { formatGold } from '../format'
import { ownedCount, type ItemsOwned } from '../owned'

/** Categories whose items come in silver, gold and iridium quality. */
const QUALITY_CATEGORIES = new Set(['채소', '과일', '꽃', '채집물', '물고기', '달걀', '우유', '동물 생산품'])
const QUALITIES: [string, number][] = [['은', 1.25], ['금', 1.5], ['이리듐', 2]]
const PAGE = 60
/** The generated list has every object (over 800); the hand-made starter list has only shipping items and seeds. */
const PARTIAL_BELOW = 400

export default function PricesSection({ owned }: { owned: ItemsOwned | null | undefined }) {
  const [prices, setPrices] = useState<Record<string, PriceEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [buyableOnly, setBuyableOnly] = useState(false)
  const [heldOnly, setHeldOnly] = useState(false)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    api.getPrices().then(setPrices, () => setFailed(true))
  }, [])

  const matches = useMemo(() => {
    if (!prices) return []
    const q = query.trim().toLowerCase()
    return Object.entries(prices)
      .filter(([id, p]) => (!q || p.nameKo.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
        && (!buyableOnly || (p.shops?.length ?? 0) > 0)
        && (!heldOnly || (owned != null && ownedCount(owned, id) > 0)))
      // Names that start with the query first, then by name.
      .sort(([, a], [, b]) => Number(!a.nameKo.startsWith(q)) - Number(!b.nameKo.startsWith(q)) || a.nameKo.localeCompare(b.nameKo, 'ko'))
  }, [prices, query, buyableOnly, heldOnly, owned])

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
          <button type="button" className={`chip-toggle${buyableOnly ? ' active' : ''}`} aria-pressed={buyableOnly}
            onClick={() => setBuyableOnly(!buyableOnly)}>살 수 있는 것만</button>
          {owned && (
            <button type="button" className={`chip-toggle${heldOnly ? ' active' : ''}`} aria-pressed={heldOnly}
              onClick={() => setHeldOnly(!heldOnly)}>가지고 있는 것만</button>
          )}
        </div>
        <p className="muted small">
          판매가는 출하 상자·상점에 팔 때의 기본 가격이에요(직업 보너스 제외). 판매처는 그 아이템을 파는 상점이고, 날마다 물건이 바뀌는 상점은 팔 수 있는 목록 기준이에요.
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
                  <span className="calc-crop">{p.nameKo}</span>
                  {p.category && <span className="tag">{p.category}</span>}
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
                          {s.shop} {s.trade ? `(${s.trade} ${s.tradeCount ?? 1}개와 교환)` : s.price != null ? formatGold(s.price) : ''}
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
    </section>
  )
}
