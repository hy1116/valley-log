import { ArrowLeft, Check } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { BundleItemSource, Catalog, CommentItemType, FarmerProgress, RecipeIngredient, SaveProgress, Source } from '../api'
import { QUALITY, ROOM_NAMES, bundleName } from '../bundles'
import Comments from '../components/Comments'
import { GoalButton } from '../components/Goals'
import { Hearts } from '../components/FriendshipList'
import VillagerGrowth from '../components/VillagerGrowth'
import { SEASONS, formatChance, formatSeasons } from '../format'
import { isMaxed } from '../friendship'
import { craftingImage, itemImage, villagerImage } from '../itemImages'
import { craftableTimes, ingredientCount, lacksKitchen, ownedCount, type ItemsOwned } from '../owned'
import type { Goals } from '../useGoals'

export type DetailSection = 'fish' | 'cooking' | 'museum' | 'friends' | 'shipping' | 'crafting' | 'bundles'

const SECTION_TITLES: Record<DetailSection, string> = {
  fish: '물고기 도감',
  cooking: '요리 도감',
  museum: '박물관 기증',
  friends: '주민 호감도',
  shipping: '출하 도감',
  crafting: '제작 도감',
  bundles: '마을회관 꾸러미',
}

const COMMENT_TYPES: Record<DetailSection, CommentItemType> = {
  fish: 'fish',
  cooking: 'cooking',
  museum: 'museum',
  friends: 'villagers',
  shipping: 'shipping',
  crafting: 'crafting',
  bundles: 'bundleItems',
}

/** 꾸러미 아이템을 얻는 방법, 쓸모 있는 순서. */
const SOURCE_GROUPS: [BundleItemSource['kind'], string][] = [
  ['any', '넣을 수 있는 것'],
  ['crop', '재배'],
  ['tree', '과일나무'],
  ['forage', '채집 장소'],
  ['artifactSpot', '땅 파기'],
  ['animal', '동물'],
  ['tap', '수액 채취'],
  ['other', '얻는 방법'],
  ['machine', '기계로 만들기'],
  ['craft', '제작'],
  ['monster', '몬스터 드롭'],
  ['shop', '파는 곳'],
  ['seedShop', '씨앗·묘목 파는 곳'],
]

const WEATHER: Record<string, string> = { sunny: '맑은 날', rainy: '비 오는 날', any: '상관없음' }
const ALL_DAY = '06:00–02:00'

interface Props {
  farmId: string
  section: DetailSection
  itemId: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
  goals: Goals
  /** 이 섹션의 목록 페이지. */
  backTo: string
}

export default function ItemDetail({ farmId, section, itemId, catalog, progress, farmer, goals, backTo }: Props) {
  const navigate = useNavigate()
  // 중괄호 본문을 쓴다. 최신 브라우저의 scrollTo는 Promise를 돌려주는데, effect가 그것을 반환하면 안 된다.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [section, itemId])
  // 목록에서 왔으면 검색어와 필터가 남도록 브라우저 기록으로 돌아간다.
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(backTo))

  // 출하 도감에도 있는 아이템은 그쪽 댓글을 함께 쓴다.
  const commentType = section === 'bundles' && catalog.details.shipping[itemId] ? 'shipping' : COMMENT_TYPES[section]
  const content = renderDetail(farmId, section, itemId, catalog, progress, farmer)
  return (
    <section className="stack-lg">
      <div className="detail-top">
        <button type="button" className="back-link" onClick={back}>
          <ArrowLeft size={16} /> {SECTION_TITLES[section]}
        </button>
        {content && (
          <GoalButton section={section} itemId={itemId} goals={goals} catalog={catalog} progress={progress} farmer={farmer} />
        )}
      </div>
      {goals.error && <p className="alert error" role="alert">{goals.error}</p>}
      {content ?? <p className="empty">항목을 찾을 수 없어요.</p>}
      {content && section !== 'friends' && section !== 'crafting' && <BundleNeeds catalog={catalog} progress={progress} itemId={itemId} />}
      {content && <Comments key={`${section}/${itemId}`} itemType={commentType} itemId={itemId} />}
    </section>
  )
}

function renderDetail(farmId: string, section: DetailSection, id: string, catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress) {
  switch (section) {
    case 'fish': {
      const fish = catalog.fish.find((f) => f.id === id)
      const d = catalog.details.fish[id]
      if (!fish || !d) return null
      const caught = farmer.fish.completedIds.includes(id)
      return (
        <>
          <DetailHeader image={itemImage(id)} name={d.nameKo} englishName={fish.name} description={d.description}
            status={caught ? { done: true, label: '잡은 적 있음' } : { done: false, label: '아직 못 잡음' }}
            tag={fish.type === 'LEGENDARY' || fish.type === 'LEGENDARY_FAMILY' ? '전설' : undefined} />
          {d.crabPot ? (
            <Facts facts={[
              ['잡는 방법', '통발'],
              ['물', d.crabPot === 'ocean' ? '바다 (해변 등)' : '민물 (강·호수)'],
              ['계절', '사계절'],
              ['기본 판매가', formatPrice(d.price)],
            ]} />
          ) : (
            <Facts facts={[
              ['계절', formatSeasons(d.seasons)],
              ['시간', !d.times || d.times.every((t) => t === ALL_DAY) ? '하루 종일' : d.times.join(', ')],
              ['날씨', WEATHER[d.weather ?? 'any']],
              ['난이도', d.difficulty != null ? String(d.difficulty) : '—'],
              ...(d.minFishingLevel ? [['필요 낚시 레벨', String(d.minFishingLevel)] as [string, string]] : []),
              ['기본 판매가', formatPrice(d.price)],
            ]} />
          )}
          {d.locations.length > 0 && (
            <Block title="잡을 수 있는 곳">
              <ul className="info-list">
                {d.locations.map((l) => (
                  <li key={l.name}>
                    <span>{l.name}</span>
                    <span className="muted">{formatSeasons(l.seasons)}</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          <Notes notes={d.notes} />
        </>
      )
    }

    case 'museum': {
      const item = catalog.museum.find((m) => m.id === id)
      const d = catalog.details.museum[id]
      if (!item || !d) return null
      const donated = progress.museum.completedIds.includes(id)
      const groups: [string, Source[]][] = [
        ['땅 파기 (유물 발굴 지점)', d.sources.filter((s) => s.kind === 'artifactSpot')],
        ['정동석·상자에서', d.sources.filter((s) => s.kind === 'geode')],
        ['몬스터 드롭', d.sources.filter((s) => s.kind === 'monster')],
      ]
      return (
        <>
          <DetailHeader image={itemImage(id)} name={d.nameKo} englishName={item.name} description={d.description}
            status={donated ? { done: true, label: '기증 완료' } : { done: false, label: '아직 기증 안 함' }}
            tag={item.kind === 'ARTIFACT' ? '유물' : '광물'} />
          {groups.filter(([, sources]) => sources.length > 0).map(([title, sources]) => (
            <Block key={title} title={title}>
              <SourceList sources={sources} />
            </Block>
          ))}
          <Notes notes={d.notes} title={d.sources.length > 0 ? '그 밖에' : '얻는 곳'} />
        </>
      )
    }

    case 'cooking': {
      const recipe = catalog.cooking.find((r) => r.id === id)
      const d = catalog.details.cooking[id]
      if (!recipe || !d) return null
      const cooked = farmer.cooking.cooked.completedIds.includes(id)
      const known = farmer.cooking.knownIds.includes(id)
      const owned = progress.itemsOwned
      return (
        <>
          <DetailHeader image={itemImage(id)} name={d.nameKo} englishName={recipe.name} description={d.description}
            status={cooked ? { done: true, label: '만들어 봄' } : { done: false, label: known ? '레시피 보유 · 아직 안 만듦' : '레시피 없음' }} />
          {owned && <Craftable times={craftableTimes(catalog, owned, d.ingredients)} known={known} cooking noKitchen={lacksKitchen(progress, farmer)} />}
          <Block title="재료">
            <Ingredients ingredients={d.ingredients} catalog={catalog} owned={owned} />
          </Block>
          <Block title="레시피 얻는 법">
            {d.sources.length > 0 ? <SourceList sources={d.sources} /> : <p className="muted">알려진 방법이 없어요.</p>}
          </Block>
        </>
      )
    }

    case 'shipping': {
      const item = catalog.shipping.find((s) => s.id === id)
      const d = catalog.details.shipping[id]
      if (!item || !d) return null
      const shipped = farmer.shipping?.completedIds.includes(id) ?? false
      return (
        <>
          <DetailHeader image={itemImage(id)} name={d.nameKo} englishName={item.name} description={d.description}
            status={farmer.shipping ? (shipped ? { done: true, label: '출하함' } : { done: false, label: '아직 출하 안 함' }) : undefined} />
          <Facts facts={[
            ['기본 판매가', formatPrice(d.price)],
          ]} />
        </>
      )
    }

    case 'bundles': {
      const d = catalog.details.bundleItems[id]
      if (!d) return null
      const isCategory = id.startsWith('-')
      const owned = progress.itemsOwned && !isCategory ? ownedCount(progress.itemsOwned, id) : null
      const growsIndoors = d.seasons && d.sources.some((s) => s.kind === 'crop' || s.kind === 'tree')
      return (
        <>
          <DetailHeader image={isCategory ? undefined : itemImage(id)} name={d.nameKo} englishName={d.name ?? d.nameKo} description={d.description} />
          {!isCategory && (
            <Facts facts={[
              ['계절', formatSeasons(d.seasons)],
              ['기본 판매가', formatPrice(d.price)],
              ...(owned != null ? [['소지품·상자', `${owned.toLocaleString('ko-KR')}개`] as [string, string]] : []),
            ]} />
          )}
          {growsIndoors && <p className="muted small">온실에서는 계절과 상관없이 키울 수 있어요.</p>}
          {SOURCE_GROUPS.map(([kind, title]) => {
            const sources = d.sources.filter((s) => s.kind === kind)
            return sources.length > 0 && <Block key={kind} title={title}><SourceList sources={sources} /></Block>
          })}
        </>
      )
    }

    case 'crafting': {
      const recipe = catalog.crafting.find((r) => r.id === id)
      const d = catalog.details.crafting[id]
      if (!recipe || !d) return null
      const crafted = farmer.crafting?.crafted.completedIds.includes(id) ?? false
      const known = farmer.crafting?.knownIds.includes(id) ?? false
      const owned = progress.itemsOwned
      return (
        <>
          <DetailHeader image={craftingImage(id)} name={d.nameKo} englishName={recipe.name} description={d.description}
            status={farmer.crafting
              ? crafted ? { done: true, label: '만들어 봄' } : { done: false, label: known ? '레시피 보유 · 아직 안 만듦' : '레시피 없음' }
              : undefined} />
          {owned && <Craftable times={craftableTimes(catalog, owned, d.ingredients)} known={farmer.crafting ? known : null} />}
          <Block title={d.yield ? `재료 (한 번에 ${d.yield}개)` : '재료'}>
            <Ingredients ingredients={d.ingredients} catalog={catalog} owned={owned} />
          </Block>
          <Block title="레시피 얻는 법">
            {d.sources.length > 0 ? <SourceList sources={d.sources} /> : <p className="muted">알려진 방법이 없어요.</p>}
          </Block>
        </>
      )
    }

    case 'friends': {
      const villager = catalog.villagers.find((v) => v.id === id)
      const d = catalog.details.villagers[id]
      if (!villager || !d) return null
      const friendship = farmer.friendships.find((f) => f.villagerId === id)
      return (
        <>
          <DetailHeader image={villagerImage(id)} name={d.nameKo} englishName={villager.name}
            status={friendship && isMaxed(friendship) ? { done: true, label: '최고 하트' } : undefined}
            tag={villager.marriageable ? '연애 가능' : undefined} />
          <Facts facts={[
            ['생일', d.birthday ? `${SEASONS[d.birthday.season]} ${d.birthday.day}일` : '—'],
            ['호감도', friendship ? `${friendship.hearts} / ${friendship.maxHearts} 하트 · ${friendship.points.toLocaleString('ko-KR')}pt` : '아직 만나지 않음'],
          ]} />
          {friendship && <Hearts hearts={friendship.hearts} maxHearts={friendship.maxHearts} />}
          <VillagerGrowth key={id} farmId={farmId} villagerId={id} progress={progress} farmer={farmer} />
          {d.loves && d.loves.length > 0 && <Block title="정말 좋아하는 선물"><Chips items={d.loves} /></Block>}
          {d.likes && d.likes.length > 0 && <Block title="좋아하는 선물"><Chips items={d.likes} /></Block>}
          {d.universalLoves && d.universalLoves.length > 0 && (
            <Block title="모두가 정말 좋아하는 선물"><Chips items={d.universalLoves} /></Block>
          )}
          {d.hates && d.hates.length > 0 && <Block title="싫어하는 선물"><Chips items={d.hates} /></Block>}
        </>
      )
    }
  }
}

interface HeaderProps {
  /** 이미지 경로. 서버에 있으면 보여 준다. */
  image?: string
  name: string
  englishName: string
  description?: string
  status?: { done: boolean; label: string }
  tag?: string
}

function DetailHeader({ image, name, englishName, description, status, tag }: HeaderProps) {
  // 서버에 이미지가 없을 수 있으니 불러올 때까지 숨긴다.
  const [shown, setShown] = useState(false)
  return (
    <div className="detail-head">
      {image && (
        <figure className="item-image" hidden={!shown}>
          <img key={image} src={image} alt={name} width={64} height={64}
            onLoad={() => setShown(true)} onError={() => setShown(false)} />
          <figcaption className="muted">이미지 © ConcernedApe</figcaption>
        </figure>
      )}
      <div className="detail-title">
        <h2 className="title">{name}</h2>
        {tag && <span className="tag">{tag}</span>}
        {status && (
          <span className={`status-pill${status.done ? ' done' : ''}`}>
            {status.done && <Check size={12} strokeWidth={3} />} {status.label}
          </span>
        )}
      </div>
      {englishName !== name && <p className="muted small">{englishName}</p>}
      {description && <p className="detail-description">{description}</p>}
    </div>
  )
}

/** 소지품과 상자에 있는 것으로 레시피를 만들 수 있는지. */
function Craftable({ times, known, cooking = false, noKitchen = false }: { times: number | null; known: boolean | null; cooking?: boolean; noKitchen?: boolean }) {
  if (times == null) return <p className="muted small">기계 재료는 보유 수를 알 수 없어서 제작 가능 여부를 확인할 수 없어요.</p>
  if (times === 0) return <p className="muted small">소지품·상자에 있는 재료로는 부족해요.</p>
  if (!known) return <p className="muted small">재료는 충분하지만 {known == null ? '레시피를 배웠는지 알 수 없어요' : '아직 레시피가 없어요'}.</p>
  if (noKitchen) return <p className="muted small">재료는 {times.toLocaleString('ko-KR')}번 만들 만큼 있지만 아직 부엌이 없어요. 집을 업그레이드하거나 야외 요리 키트를 써야 해요.</p>
  return <p className="small owned-note"><Check size={13} /> {cooking ? '요리' : '제작'} 가능 · 소지품·상자 재료로 {times.toLocaleString('ko-KR')}번 만들 수 있어요</p>
}

/** 레시피 재료와, 알 수 있으면 가진 개수. */
function Ingredients({ ingredients, catalog, owned }: { ingredients: RecipeIngredient[]; catalog: Catalog; owned: ItemsOwned | null | undefined }) {
  return (
    <ul className="info-list">
      {ingredients.map((i) => {
        const held = owned ? ingredientCount(catalog, owned, i.id) : null
        return (
          <li key={i.id}>
            <span>{i.name}</span>
            <span className="muted">
              {held != null && <span className={held >= i.count ? 'owned-note' : undefined}>보유 {held.toLocaleString('ko-KR')}</span>}
              {held != null ? ` / 필요 ${i.count}` : `×${i.count}`}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function formatPrice(price: number | undefined) {
  return price ? `${price.toLocaleString('ko-KR')}골드` : '—'
}

function Facts({ facts }: { facts: [string, string][] }) {
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label} className="card fact">
          <dt className="muted small">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="stack-sm">
      <h3 className="group-title">{title}</h3>
      {children}
    </div>
  )
}

/** 이 아이템이 필요한 농장의 꾸러미. */
function BundleNeeds({ catalog, progress, itemId }: { catalog: Catalog; progress: SaveProgress; itemId: string }) {
  const needs = (progress.communityCenter?.rooms ?? []).flatMap((room) => room.bundles.flatMap((bundle) =>
    bundle.items.filter((item) => item.id === itemId).map((item) => ({ room, bundle, item }))))
  if (needs.length === 0) return null
  return (
    <Block title="필요한 꾸러미">
      <ul className="info-list">
        {needs.map(({ room, bundle, item }, i) => (
          <li key={`${bundle.index}-${i}`}>
            <span>
              {ROOM_NAMES[room.id] ?? room.id} · {bundleName(catalog, bundle)} ×{item.count}
              {QUALITY[item.quality] && ` (${QUALITY[item.quality]} 품질 이상)`}
            </span>
            <span className="muted">{item.donated ? '넣음' : bundle.complete ? '꾸러미 완료' : '아직 안 넣음'}</span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

function SourceList({ sources }: { sources: (Source | BundleItemSource)[] }) {
  return (
    <ul className="info-list">
      {sources.map((s, i) => (
        <li key={`${s.label}-${i}`}>
          <span>{s.label}</span>
          {'seasons' in s && s.seasons && <span className="muted">{formatSeasons(s.seasons)}</span>}
          {s.chance != null && s.chance > 0 && <span className="muted">{formatChance(s.chance)}</span>}
        </li>
      ))}
    </ul>
  )
}

function Notes({ notes, title = '참고' }: { notes?: string[]; title?: string }) {
  if (!notes || notes.length === 0) return null
  return (
    <Block title={title}>
      <ul className="info-list">
        {notes.map((n) => <li key={n}><span>{n}</span></li>)}
      </ul>
    </Block>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="chip-list">
      {items.map((item) => <li key={item} className="tag">{item}</li>)}
    </ul>
  )
}
