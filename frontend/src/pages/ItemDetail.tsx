import { ArrowLeft, Check } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { Catalog, CommentItemType, FarmerProgress, SaveProgress, Source } from '../api'
import Comments from '../components/Comments'
import { Hearts } from '../components/FriendshipList'
import { SEASONS, formatChance, formatSeasons } from '../format'
import { isMaxed } from '../friendship'
import { craftingImage, itemImage, villagerImage } from '../itemImages'

export type DetailSection = 'fish' | 'cooking' | 'museum' | 'friends' | 'shipping' | 'crafting'

const SECTION_TITLES: Record<DetailSection, string> = {
  fish: '물고기 도감',
  cooking: '요리 도감',
  museum: '박물관 기증',
  friends: '주민 호감도',
  shipping: '출하 도감',
  crafting: '제작 도감',
}

const COMMENT_TYPES: Record<DetailSection, CommentItemType> = {
  fish: 'fish',
  cooking: 'cooking',
  museum: 'museum',
  friends: 'villagers',
  shipping: 'shipping',
  crafting: 'crafting',
}

const WEATHER: Record<string, string> = { sunny: '맑은 날', rainy: '비 오는 날', any: '상관없음' }
const ALL_DAY = '06:00–02:00'

interface Props {
  section: DetailSection
  itemId: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
  /** The section's list page. */
  backTo: string
}

export default function ItemDetail({ section, itemId, catalog, progress, farmer, backTo }: Props) {
  const navigate = useNavigate()
  // Block body: newer browsers return a Promise from scrollTo, and an effect must not return one.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [section, itemId])
  // Go back in history when we came from the list, so its search and filter are kept.
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(backTo))

  const content = renderDetail(section, itemId, catalog, progress, farmer)
  return (
    <section className="stack-lg detail">
      <button type="button" className="back-link" onClick={back}>
        <ArrowLeft size={16} /> {SECTION_TITLES[section]}
      </button>
      {content ?? <p className="empty">항목을 찾을 수 없어요.</p>}
      {content && <Comments key={`${section}/${itemId}`} itemType={COMMENT_TYPES[section]} itemId={itemId} />}
    </section>
  )
}

function renderDetail(section: DetailSection, id: string, catalog: Catalog, progress: SaveProgress, farmer: FarmerProgress) {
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
            ]} />
          ) : (
            <Facts facts={[
              ['계절', formatSeasons(d.seasons)],
              ['시간', !d.times || d.times.every((t) => t === ALL_DAY) ? '하루 종일' : d.times.join(', ')],
              ['날씨', WEATHER[d.weather ?? 'any']],
              ['난이도', d.difficulty != null ? String(d.difficulty) : '—'],
              ...(d.minFishingLevel ? [['필요 낚시 레벨', String(d.minFishingLevel)] as [string, string]] : []),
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
      return (
        <>
          <DetailHeader image={itemImage(id)} name={d.nameKo} englishName={recipe.name} description={d.description}
            status={cooked ? { done: true, label: '만들어 봄' } : { done: false, label: known ? '레시피 보유 · 아직 안 만듦' : '레시피 없음' }} />
          <Block title="재료">
            <ul className="info-list">
              {d.ingredients.map((i) => (
                <li key={i.name}>
                  <span>{i.name}</span>
                  <span className="muted">×{i.count}</span>
                </li>
              ))}
            </ul>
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
            ['기본 판매가', d.price ? `${d.price.toLocaleString('ko-KR')}골드` : '—'],
            ['출하 방법', '출하 상자에 넣기'],
          ]} />
        </>
      )
    }

    case 'crafting': {
      const recipe = catalog.crafting.find((r) => r.id === id)
      const d = catalog.details.crafting[id]
      if (!recipe || !d) return null
      const crafted = farmer.crafting?.crafted.completedIds.includes(id) ?? false
      const known = farmer.crafting?.knownIds.includes(id) ?? false
      return (
        <>
          <DetailHeader image={craftingImage(id)} name={d.nameKo} englishName={recipe.name} description={d.description}
            status={farmer.crafting
              ? crafted ? { done: true, label: '만들어 봄' } : { done: false, label: known ? '레시피 보유 · 아직 안 만듦' : '레시피 없음' }
              : undefined} />
          <Block title={d.yield ? `재료 (한 번에 ${d.yield}개)` : '재료'}>
            <ul className="info-list">
              {d.ingredients.map((i) => (
                <li key={i.name}>
                  <span>{i.name}</span>
                  <span className="muted">×{i.count}</span>
                </li>
              ))}
            </ul>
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
  /** Path of the image, shown if the server has it. */
  image: string
  name: string
  englishName: string
  description?: string
  status?: { done: boolean; label: string }
  tag?: string
}

function DetailHeader({ image, name, englishName, description, status, tag }: HeaderProps) {
  // Hidden until it loads: the server may not have the images.
  const [shown, setShown] = useState(false)
  return (
    <div className="detail-head">
      <figure className="item-image" hidden={!shown}>
        <img key={image} src={image} alt={name} width={64} height={64}
          onLoad={() => setShown(true)} onError={() => setShown(false)} />
        <figcaption className="muted">이미지 © ConcernedApe</figcaption>
      </figure>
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

function SourceList({ sources }: { sources: Source[] }) {
  return (
    <ul className="info-list">
      {sources.map((s, i) => (
        <li key={`${s.label}-${i}`}>
          <span>{s.label}</span>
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
