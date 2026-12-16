import { ArrowRight, ChevronDown, Users, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError, api, type Catalog, type FarmView, type FarmerProgress, type SaveProgress } from '../api'
import { compare, itemInfo, overall, rate, type Comparison, type Side } from '../compare'
import { formatGameDate, formatGold } from '../format'
import { farmIdIn, forgetFriend, loadFriends, rememberFriend, type FriendFarm } from '../friends'
import { loadRecentFarms } from '../recentFarms'
import ListImage, { ImageCredit } from './ListImage'

const FIRST = 30
const NO_DATA = '아직 게임과 연결되지 않은 농장이에요. 친구가 모드를 설치하고 게임을 켜면 비교할 수 있어요.'

interface Props {
  farmId: string
  base: string
  name: string
  catalog: Catalog
  progress: SaveProgress
  farmer: FarmerProgress
}

function problem(e: unknown) {
  return e instanceof ApiError && e.status === 404
    ? '농장을 찾을 수 없어요. 링크를 다시 확인해 주세요.'
    : '농장을 불러오지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** 지금 보는 농장과 친구 농장의 진행도를 나란히 보여 준다. 친구 농장은 링크로 추가하고 이 브라우저에만 저장한다. */
export default function CompareSection({ farmId, base, name, catalog, progress, farmer }: Props) {
  const [friends, setFriends] = useState(() => loadFriends().filter((f) => f.id !== farmId))
  const [chosen, setChosen] = useState<string | null>(friends[0]?.id ?? null)
  const [link, setLink] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent] = useState(loadRecentFarms)
  const suggestions = recent.filter((f) => f.linked && f.id !== farmId && !friends.some((friend) => friend.id === f.id)).slice(0, 5)

  const update = (next: FriendFarm[]) => setFriends(next.filter((f) => f.id !== farmId))

  const add = async (id: string) => {
    setWorking(true)
    setError(null)
    try {
      const farm = await api.getFarm(id)
      if (!farm.progress) {
        setError(NO_DATA)
        return
      }
      update(rememberFriend({ id: farm.id, name: farm.name ?? '이름 없는 농장' }))
      setChosen(farm.id)
      setLink('')
    } catch (e) {
      setError(problem(e))
    } finally {
      setWorking(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = farmIdIn(link)
    if (!id) setError('농장 링크가 아니에요. 친구의 대시보드에서 ‘공유’를 눌러 받은 링크를 붙여 넣어 주세요.')
    else if (id === farmId) setError('지금 보고 있는 농장이에요. 친구의 농장 링크를 붙여 넣어 주세요.')
    else void add(id)
  }

  const remove = (friend: FriendFarm) => {
    const next = forgetFriend(friend.id).filter((f) => f.id !== farmId)
    setFriends(next)
    if (chosen === friend.id) setChosen(next[0]?.id ?? null)
  }

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title"><h2 className="title-sm">친구와 비교</h2></div>
      </div>
      {friends.length === 0 && (
        <div className="card empty-state">
          <span className="icon-box"><Users size={20} /></span>
          <h3 className="title-sm">친구 농장을 추가해 보세요</h3>
          <p className="muted">친구가 대시보드의 ‘공유’ 버튼으로 보낸 링크를 아래에 붙여 넣으면 두 농장을 나란히 볼 수 있어요.</p>
        </div>
      )}
      {friends.length > 0 && (
        <div className="friend-farms">
          {friends.map((friend) => (
            <span key={friend.id} className={`friend-farm${friend.id === chosen ? ' active' : ''}`}>
              <button type="button" aria-pressed={friend.id === chosen} onClick={() => setChosen(friend.id)}>{friend.name}</button>
              <button type="button" aria-label={`${friend.name} 목록에서 빼기`} title="목록에서 빼기" onClick={() => remove(friend)}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}
      {chosen && (
        <FriendComparison key={chosen} friendId={chosen} base={base} name={name} catalog={catalog} progress={progress} farmer={farmer} />
      )}
      <form className="compare-add" onSubmit={submit}>
        <label className="field">
          <span className="small">친구 농장 링크</span>
          <input value={link} placeholder="https://valleylog.hypepia.com/farms/…" autoComplete="off" spellCheck={false} onChange={(e) => setLink(e.target.value)} />
        </label>
        <button type="submit" className="btn primary" disabled={working || !link.trim()}>{working ? '찾는 중…' : '추가'}</button>
      </form>
      {error && <p className="alert error" role="alert">{error}</p>}
      {suggestions.length > 0 && (
        <div className="stack-sm">
          <p className="muted small">최근에 본 농장에서 고르기</p>
          <div className="filters">
            {suggestions.map((f) => (
              <button key={f.id} type="button" className="btn" disabled={working} onClick={() => void add(f.id)}>{f.name ?? '이름 없는 농장'}</button>
            ))}
          </div>
        </div>
      )}
      <p className="muted small">추가한 농장은 이 브라우저에만 저장되고, 친구에게 알리지 않아요.</p>
    </section>
  )
}

function FriendComparison({ friendId, base, name, catalog, progress, farmer }: Omit<Props, 'farmId'> & { friendId: string }) {
  const [farm, setFarm] = useState<FarmView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [farmerIndex, setFarmerIndex] = useState(0)
  const [hasImages, setHasImages] = useState(false)

  useEffect(() => {
    let active = true
    api.getFarm(friendId).then((loaded) => active && setFarm(loaded)).catch((e) => active && setError(problem(e)))
    return () => { active = false }
  }, [friendId])

  if (error) return <p className="alert error" role="alert">{error}</p>
  if (!farm) return <p className="empty">친구 농장을 불러오는 중…</p>
  const friend = farm.progress?.farmers[farmerIndex]
  if (!farm.progress || !friend) return <p className="empty">{NO_DATA}</p>

  const friendFarm = farm.name ?? '이름 없는 농장'
  const friendName = friendFarm === name ? `${friendFarm} (친구)` : friendFarm
  const rows = compare({ progress, farmer }, { progress: farm.progress, farmer: friend })
  const mine = overall(rows.map((r) => r.mine))
  const theirs = overall(rows.map((r) => r.theirs))
  return (
    <div className="stack">
      {farm.progress.farmers.length > 1 && (
        <label className="select compare-farmer">
          <span className="small">친구 농장의 농부</span>
          <select value={farmerIndex} onChange={(e) => setFarmerIndex(Number(e.target.value))}>
            {farm.progress.farmers.map((f, i) => <option key={f.uniqueId} value={i}>{f.name}{f.host ? ' (호스트)' : ''}</option>)}
          </select>
        </label>
      )}
      <div className="compare-farms">
        <FarmSummary name={name} progress={progress} farmer={farmer} rate={mine} ahead={mine > theirs} />
        <FarmSummary name={friendName} progress={farm.progress} farmer={friend} rate={theirs} ahead={theirs > mine} to={`/farms/${friendId}`} />
      </div>
      <p className="muted small">종합 달성률은 아래 {rows.length}개 항목의 평균이에요. 오래 할수록 높아지니 게임 날짜도 함께 봐 주세요. 항목을 누르면 서로 다른 것이 나와요.</p>
      <div className="stack-sm">
        {rows.map((row) => (
          <CompareRow key={row.section} row={row} name={name} friendName={friendName} base={base} catalog={catalog} onImage={() => setHasImages(true)} />
        ))}
      </div>
      {hasImages && <ImageCredit />}
    </div>
  )
}

function FarmSummary({ name, progress, farmer, rate, ahead, to }: { name: string; progress: SaveProgress; farmer: FarmerProgress; rate: number; ahead: boolean; to?: string }) {
  return (
    <div className="card stat">
      <span className="stat-label">{name}</span>
      <span className={`stat-value${ahead ? '' : ' behind'}`}>{rate.toFixed(1)}%</span>
      <span className="muted small">{formatGameDate(progress.date)}</span>
      <span className="muted small">총 수익 {formatGold(farmer.totalMoneyEarned)}</span>
      {to && <Link to={to} className="small compare-visit">농장 보기 <ArrowRight size={13} /></Link>}
    </div>
  )
}

interface RowProps {
  row: Comparison
  name: string
  friendName: string
  base: string
  catalog: Catalog
  onImage: () => void
}

function CompareRow({ row, name, friendName, base, catalog, onImage }: RowProps) {
  const [open, setOpen] = useState(false)
  const unit = row.section === 'friends' ? ' 하트' : ''
  const bar = (label: string, side: Side, ahead: boolean) => (
    <span className={`compare-side${ahead ? ' ahead' : ''}`}>
      <span className="compare-name">{label}</span>
      <span className="compare-bar" aria-hidden><span style={{ width: `${rate(side)}%` }} /></span>
      <span className="compare-count">{side.done} / {side.total}{unit}</span>
    </span>
  )
  const difference = rate(row.mine) - rate(row.theirs)
  return (
    <div className="card compare-row">
      <button type="button" className="compare-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="compare-label">{row.label} <ChevronDown size={16} /></span>
        {bar(name, row.mine, difference > 0)}
        {bar(friendName, row.theirs, difference < 0)}
      </button>
      {open && (
        <div className="stack compare-items">
          {row.section === 'friends' && <p className="muted small">하트를 다 채운 주민을 비교해요.</p>}
          <Items title={`${friendName}만 한 것`} ids={row.onlyTheirs} row={row} base={base} catalog={catalog} onImage={onImage} />
          <Items title={`${name}만 한 것`} ids={row.onlyMine} row={row} base={base} catalog={catalog} onImage={onImage} />
        </div>
      )}
    </div>
  )
}

function Items({ title, ids, row, base, catalog, onImage }: Pick<RowProps, 'row' | 'base' | 'catalog' | 'onImage'> & { title: string; ids: string[] }) {
  const [all, setAll] = useState(false)
  const items = ids.map((id) => ({ id, ...itemInfo(row.section, id, catalog) }))
  return (
    <div className="stack-sm">
      <h3 className="group-title">{title} <span className="muted">{ids.length}개</span></h3>
      {ids.length === 0 && <p className="muted small">없어요.</p>}
      <ul className="compare-list">
        {(all ? items : items.slice(0, FIRST)).map(({ id, name, image, path }) => {
          const content = <>{image && <ListImage src={image} onLoad={onImage} />}<span>{name}</span></>
          return <li key={id}>{path ? <Link to={base + path}>{content}</Link> : content}</li>
        })}
      </ul>
      {!all && items.length > FIRST && <div><button type="button" className="btn" onClick={() => setAll(true)}>{items.length - FIRST}개 더 보기</button></div>}
    </div>
  )
}
