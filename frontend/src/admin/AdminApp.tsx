import { Check, ChevronLeft, ChevronRight, Copy, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { formatAgo } from '../format'
import ThemeButton from '../components/ThemeButton'
import LinkToasts from './LinkToasts'

interface Summary {
  totals: { farms: number; linked: number; syncedToday: number; syncedThisWeek: number; feedback: number; comments: number; guides: number }
  days: { day: string; created: number; linked: number; synced: number }[]
}
interface Page<T> { items: T[]; page: number; pageSize: number; total: number }
interface FarmRow {
  id: string
  name: string | null
  createdAt: string
  lastReceivedAt: string | null
  /** 업로드한 세이브면 false, 데이터가 없으면 null. */
  viaMod: boolean | null
  modVersion: string | null
  gameVersion: string | null
  installId: string | null
  farmers: number | null
}
interface FeedbackRow { id: string; category: string; body: string; email: string | null; page: string | null; createdAt: string
  reply: string | null
  repliedAt: string | null
  /** 보낸 브라우저가 사이트에서 답변을 볼 수 있는지. */
  readable: boolean
}
interface CommentRow { id: string; itemType: string; itemId: string; itemName: string | null; author: string; body: string; createdAt: string; reply: boolean }
interface GuideRow { id: string; title: string; author: string; body: string; createdAt: string; comments: number }
interface AccessRow { id: number; at: string; kind: string; farmId: string | null; client: string; detail: string | null }
/** 모든 농장에서 난 같은 오류. 버전과 운영체제는 쉼표로 나열한다. */
interface ModErrorRow {
  fingerprint: string
  type: string
  message: string | null
  stack: string | null
  reports: number
  farms: number
  modVersions: string
  smapiVersions: string | null
  gameVersions: string | null
  systems: string | null
  firstAt: string
  lastAt: string
}

/** 시간은 밀리초 단위다. */
interface TrafficRoute { method: string; route: string; requests: number; clientErrors: number; errors: number; average: number; slowest: number }
interface Traffic { points: { at: string; requests: number; errors: number }[]; routes: TrafficRoute[] }

const TABS = [['summary', '현황'], ['farms', '농장'], ['posts', '글'], ['feedback', '피드백'], ['errors', '모드 오류'], ['access', '접속 기록'], ['traffic', '트래픽']] as const
type Tab = (typeof TABS)[number][0]
/** 서버의 valleylog.mod-errors.enabled처럼 꺼 둔다. 아직 오류를 보내는 모드가 없다. */
const SHOW_MOD_ERRORS: boolean = false

const SITE = 'https://valleylog.hypepia.com'
const CATEGORIES: Record<string, string> = { bug: '버그', idea: '제안', other: '기타' }
const KINDS: Record<string, string> = {
  FARM_CREATED: '농장 생성', MOD_DOWNLOADED: '모드 다운로드', KEY_REPLACED: '열쇠 교체', FARM_DELETED: '농장 삭제', SAVE_UPLOADED: '세이브 업로드',
  SYNC_ADDRESS: '동기화 IP', COMMENT_CREATED: '댓글 작성', COMMENT_DELETED: '댓글 삭제', GUIDE_CREATED: '공략 작성',
  GUIDE_UPDATED: '공략 수정', GUIDE_DELETED: '공략 삭제',
  GUESTBOOK_CREATED: '방명록 작성', GUESTBOOK_DELETED: '방명록 삭제', GUESTBOOK_CHANGED: '방명록 열기·닫기', KEY_REJECTED: '잘못된 열쇠', RATE_LIMITED: '횟수 제한',
}

const ITEM_TYPES: Record<string, string> = {
  fish: '물고기', museum: '박물관', cooking: '요리', villagers: '주민', shipping: '출하', crafting: '제작', bundleItems: '꾸러미 아이템', guides: '공략',
}

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' })
const count = (n: number) => n.toLocaleString('ko-KR')

/** 운영자 API에서 불러온다. 불러오는 동안에는 null. */
function useAdmin<T>(path: string, version: number) {
  const [state, setState] = useState<{ path: string; data: T | null; failed: boolean }>({ path, data: null, failed: false })
  useEffect(() => {
    let current = true
    fetch(`/api/admin/${path}`)
      .then((r) => (r.ok ? r.json() as Promise<T> : Promise.reject(new Error(String(r.status)))))
      .then((data) => { if (current) setState({ path, data, failed: false }) })
      .catch(() => { if (current) setState({ path, data: null, failed: true }) })
    return () => { current = false }
  }, [path, version])
  // 다른 페이지나 필터에서 불러온 것은 여기에 보여 주지 않는다.
  return state.path === path ? state : { path, data: null, failed: false }
}

/** 운영자가 요청한 변경. 먼저 확인을 받는다. */
interface Action {
  title: string
  text: string
  button: string
  /** 실수하면 피해가 가장 큰 작업이라 직접 입력하게 한다. */
  type?: string
  method: 'DELETE' | 'POST'
  path: string
  /** 서버의 응답을 보여 준다. 없으면 창만 닫힌다. */
  result?: (body: { ingestToken: string }) => ReactNode
}

function ConfirmDialog({ action, onClose, onDone }: { action: Action; onClose: () => void; onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ReactNode>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  async function run(e: FormEvent) {
    e.preventDefault()
    setWorking(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/${action.path}`, { method: action.method })
      if (!response.ok) throw new Error(String(response.status))
      if (action.result) setResult(action.result(await response.json()))
      else onClose()
      onDone()
    } catch (err) {
      setError((err as Error).message === '404' ? '이미 지워졌거나 없는 항목이에요.' : '하지 못했어요. 새로고침해서 로그인한 뒤 다시 시도해 주세요.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <dialog ref={dialog} className="card admin-dialog" onClose={onClose} onCancel={(e) => { if (working || result) e.preventDefault() }}>
      <h2 className="title-sm">{action.title}</h2>
      {result ? (
        <div className="stack">
          {result}
          <div className="admin-dialog-foot"><button type="button" className="btn" onClick={onClose}>닫기</button></div>
        </div>
      ) : (
        <form className="stack" onSubmit={run}>
          <p>{action.text}</p>
          {action.type && (
            <label className="field">
              <span className="small">계속하려면 <span className="mono">{action.type}</span> 을(를) 입력하세요</span>
              <input value={typed} autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
            </label>
          )}
          {error && <p className="alert error" role="alert">{error}</p>}
          <div className="admin-dialog-foot">
            <button type="button" className="btn" disabled={working} onClick={onClose}>취소</button>
            <button type="submit" className="btn primary" disabled={working || (action.type != null && typed.trim() !== action.type)}>{working ? '처리 중…' : action.button}</button>
          </div>
        </form>
      )}
    </dialog>
  )
}

function NewKey({ token }: { token: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <>
      <p className="alert warning">새 열쇠는 지금만 볼 수 있어요. 복사해서 농장 주인에게만 보내 주세요.</p>
      <div className="token-row">
        <code className="code-inline token">{token}</code>
        <button type="button" className="btn icon" aria-label="새 열쇠 복사" onClick={() => { void navigator.clipboard.writeText(token).then(() => setCopied(true)) }}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
      <p className="small">주인은 <span className="mono">Mods/ValleyLog/config.json</span>의 <strong>IngestToken</strong> 값을 이 열쇠로 바꾸면 돼요.</p>
    </>
  )
}

function Loading({ failed }: { failed: boolean }) {
  if (!failed) return <p className="muted">불러오는 중…</p>
  return (
    <div className="stack-sm">
      <p className="alert error">불러오지 못했어요. 로그인이 끝났다면 새로고침해서 다시 로그인해 주세요.</p>
      <div><button type="button" className="btn" onClick={() => window.location.reload()}>새로고침</button></div>
    </div>
  )
}

export default function AdminApp() {
  const [tab, setTab] = useState<Tab>('summary')
  const [version, setVersion] = useState(0)
  /** 접속 기록을 좁혀 볼 농장. */
  const [farm, setFarm] = useState<string | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  return (
    <div className="admin">
      <header className="admin-head">
        <h1 className="title">Valley Log 관리자</h1>
        <nav className="now-filter" aria-label="화면">
          {TABS.filter(([id]) => id !== 'errors' || SHOW_MOD_ERRORS).map(([id, label]) => (
            <button key={id} type="button" className={`chip-toggle${tab === id ? ' active' : ''}`} aria-pressed={tab === id}
              onClick={() => { setTab(id); setFarm(null) }}>{label}</button>
          ))}
        </nav>
        <button type="button" className="btn icon" aria-label="다시 불러오기" title="다시 불러오기" onClick={() => setVersion(version + 1)}><RefreshCw size={16} /></button>
        <ThemeButton />
      </header>
      <main className="stack">
        {tab === 'summary' && <SummaryTab version={version} />}
        {tab === 'farms' && <FarmsTab version={version} onLog={(id) => { setFarm(id); setTab('access') }} onAction={setAction} />}
        {tab === 'posts' && <PostsTab version={version} onAction={setAction} />}
        {tab === 'feedback' && <FeedbackTab version={version} onReplied={() => setVersion((v) => v + 1)} />}
        {tab === 'errors' && <ModErrorsTab version={version} onAction={setAction} />}
        {tab === 'access' && <AccessTab key={farm} version={version} farm={farm} onAll={() => setFarm(null)} />}
        {tab === 'traffic' && <TrafficTab version={version} />}
      </main>
      <LinkToasts onLinked={() => setVersion((v) => v + 1)} onShow={() => { setTab('farms'); setFarm(null) }} />
      {action && <ConfirmDialog action={action} onClose={() => setAction(null)} onDone={() => setVersion((v) => v + 1)} />}
    </div>
  )
}

function SummaryTab({ version }: { version: number }) {
  const { data, failed } = useAdmin<Summary>('summary', version)
  if (!data) return <Loading failed={failed} />
  const t = data.totals
  const stats: [string, number][] = [
    ['전체 농장', t.farms], ['연동된 농장', t.linked], ['연동 안 된 농장', t.farms - t.linked], ['오늘 동기화', t.syncedToday],
    ['최근 7일 동기화', t.syncedThisWeek], ['피드백', t.feedback], ['댓글', t.comments], ['공략', t.guides],
  ]
  return (
    <>
      <div className="admin-stats">
        {stats.map(([label, value]) => (
          <div key={label} className="card admin-stat"><span className="muted small">{label}</span><strong>{count(value)}</strong></div>
        ))}
      </div>
      <section className="card stack">
        <div className="section-title">
          <h2 className="title-sm">날짜별 새 농장</h2>
          <span className="muted small admin-legend"><span><i className="linked" />연동됨</span><span><i />아직</span></span>
        </div>
        <DayBars days={data.days.map((d) => ({ day: d.day, value: d.created, filled: d.linked, title: `${d.created}개 생성, ${d.linked}개 연동` }))} />
      </section>
      <section className="card stack">
        <div className="section-title">
          <h2 className="title-sm">날짜별 동기화한 농장</h2>
          <span className="muted small">그날 게임을 했거나 세이브를 올린 농장 수</span>
        </div>
        <DayBars days={data.days.map((d) => ({ day: d.day, value: d.synced, title: `${d.synced}개 동기화` }))} />
      </section>
    </>
  )
}

/** @param filled 막대에서 초록으로 채울 만큼 */
function DayBars({ days }: { days: { day: string; value: number; filled?: number; title: string }[] }) {
  const most = Math.max(1, ...days.map((d) => d.value))
  return (
    <ol className="admin-days">
      {days.map((d) => (
        <li key={d.day} title={`${d.day}: ${d.title}`}>
          {d.value > 0 && <span>{count(d.value)}</span>}
          <div className="admin-bar" style={{ height: `${(d.value / most) * 75}%` }}>
            {d.filled != null && <span style={{ height: `${d.value ? (d.filled / d.value) * 100 : 0}%` }} />}
          </div>
          <span>{Number(d.day.slice(5, 7))}/{Number(d.day.slice(8))}</span>
        </li>
      ))}
    </ol>
  )
}

const ms = (n: number) => (n < 10 ? n.toFixed(1) : count(Math.round(n))) + 'ms'
const share = (part: number, all: number) => (part === 0 ? '0%' : part / all < 0.001 ? '0.1% 미만' : `${((part / all) * 100).toFixed(1)}%`)

function TrafficTab({ version }: { version: number }) {
  const [sync, setSync] = useState(false)
  const [days, setDays] = useState(false)
  const { data, failed } = useAdmin<Traffic>(`traffic?sync=${sync}&days=${days}`, version)
  return (
    <>
      <div className="now-filter">
        {([[false, '사이트·API'], [true, '모드 동기화']] as const).map(([value, label]) => (
          <button key={label} type="button" className={`chip-toggle${sync === value ? ' active' : ''}`} aria-pressed={sync === value} onClick={() => setSync(value)}>{label}</button>
        ))}
        <span className="admin-gap" aria-hidden />
        {([[false, '24시간'], [true, '14일']] as const).map(([value, label]) => (
          <button key={label} type="button" className={`chip-toggle${days === value ? ' active' : ''}`} aria-pressed={days === value} onClick={() => setDays(value)}>{label}</button>
        ))}
      </div>
      {!data ? <Loading failed={failed} /> : <TrafficView data={data} days={days} />}
    </>
  )
}

function TrafficView({ data, days }: { data: Traffic; days: boolean }) {
  const sum = (of: (r: TrafficRoute) => number) => data.routes.reduce((total, r) => total + of(r), 0)
  const requests = sum((r) => r.requests)
  const errors = sum((r) => r.errors)
  const most = Math.max(1, ...data.points.map((p) => p.requests))
  const label = (at: string, long: boolean) => new Date(at).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul', ...(days || long ? { month: 'numeric', day: 'numeric' } : {}), ...(days ? {} : { hour: 'numeric', hourCycle: 'h23' }),
  })
  const stats: [string, string][] = [
    ['요청', count(requests)],
    ['서버 오류 (5xx)', errors === 0 ? '0' : `${count(errors)} (${share(errors, requests)})`],
    ['거절 (4xx)', count(sum((r) => r.clientErrors))],
    ['평균 응답', requests === 0 ? '—' : ms(sum((r) => r.average * r.requests) / requests)],
  ]
  return (
    <>
      <div className="admin-stats">
        {stats.map(([name, value]) => (
          <div key={name} className="card admin-stat"><span className="muted small">{name}</span><strong>{value}</strong></div>
        ))}
      </div>
      <section className="card stack">
        <div className="section-title">
          <h2 className="title-sm">{days ? '날짜별 요청' : '시간별 요청'}</h2>
          <span className="muted small">가장 많을 때 {count(Math.max(0, ...data.points.map((p) => p.requests)))}</span>
        </div>
        <ol className="traffic-bars">
          {data.points.map((p, i) => (
            <li key={p.at} tabIndex={0} aria-label={`${label(p.at, true)}: 요청 ${count(p.requests)}, 서버 오류 ${count(p.errors)}`}>
              <div className="traffic-plot" aria-hidden><span style={{ height: `${(p.requests / most) * 100}%` }} /></div>
              <span className="traffic-label" aria-hidden>{(data.points.length - 1 - i) % (days ? 3 : 4) === 0 ? label(p.at, false) : ''}</span>
              <div className={`traffic-tip${i >= data.points.length / 2 ? ' left' : ''}`} aria-hidden>
                <strong>{count(p.requests)}</strong> 요청
                <span className="muted small">{label(p.at, true)} · 서버 오류 {count(p.errors)}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {data.routes.length === 0 ? <p className="empty">아직 기록이 없어요.</p> : (
        <Table head={['API', '요청', '서버 오류', '거절', '평균', '최대']}>
          {data.routes.map((r) => (
            <tr key={`${r.method} ${r.route}`}>
              <td className="mono">{r.method} {r.route === '(unknown)' ? '없는 주소' : r.route}</td>
              <td>{count(r.requests)}</td>
              <td>{count(r.errors)}</td>
              <td>{count(r.clientErrors)}</td>
              <td>{ms(r.average)}</td>
              <td>{ms(r.slowest)}</td>
            </tr>
          ))}
        </Table>
      )}
      <p className="muted small">방문자 정보 없이 횟수와 시간만 90일 동안 보관해요. 관리자 화면의 요청은 세지 않아요.</p>
    </>
  )
}

function Pager({ page, onPage }: { page: Page<unknown>; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(page.total / page.pageSize))
  return (
    <div className="now-filter">
      <span className="muted small">모두 {count(page.total)}개</span>
      {(pages > 1 || page.page > 0) && (
        <>
          <button type="button" className="btn icon" disabled={page.page === 0} aria-label="이전" onClick={() => onPage(page.page - 1)}><ChevronLeft size={16} /></button>
          <span className="small">{page.page + 1} / {pages}</span>
          <button type="button" className="btn icon" disabled={page.page + 1 >= pages} aria-label="다음" onClick={() => onPage(page.page + 1)}><ChevronRight size={16} /></button>
        </>
      )}
    </div>
  )
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card admin-table">
      <table>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function deleteFarm(f: FarmRow): Action {
  const name = f.name ?? '이름 없는 농장'
  return {
    title: '농장 삭제',
    text: f.viaMod == null
      ? `${name}(${f.id.slice(0, 8)})을 지울까요? 아직 연동되지 않았지만, 방금 모드를 받아 설치 중인 사람의 농장이면 그 모드를 쓸 수 없게 돼요.`
      : `${name}(${f.id.slice(0, 8)})의 진행도와 성장 기록을 모두 지워요. 되돌릴 수 없고, 주인의 모드도 더 이상 연동되지 않아요.`,
    button: '삭제',
    type: f.viaMod == null ? undefined : f.id.slice(0, 8),
    method: 'DELETE',
    path: `farms/${f.id}`,
  }
}

function resetKey(f: FarmRow): Action {
  return {
    title: '열쇠 재발급',
    text: `${f.name ?? '이름 없는 농장'}(${f.id.slice(0, 8)})의 열쇠를 새로 만들까요? 지금 열쇠는 바로 막혀서, 주인이 새 열쇠를 넣을 때까지 동기화가 멈춰요. 주인이 맞는지 접속 기록에서 먼저 확인하세요.`,
    button: '재발급',
    method: 'POST',
    path: `farms/${f.id}/key`,
    result: (body) => <NewKey token={body.ingestToken} />,
  }
}

function FarmsTab({ version, onLog, onAction }: { version: number; onLog: (farmId: string) => void; onAction: (action: Action) => void }) {
  const [linked, setLinked] = useState<boolean | null>(null)
  const [page, setPage] = useState(0)
  const [now] = useState(Date.now)
  const { data, failed } = useAdmin<Page<FarmRow>>(`farms?page=${page}${linked == null ? '' : `&linked=${linked}`}`, version)
  return (
    <>
      <div className="now-filter">
        {([[null, '전체'], [true, '연동됨'], [false, '연동 안 됨']] as const).map(([value, label]) => (
          <button key={label} type="button" className={`chip-toggle${linked === value ? ' active' : ''}`} aria-pressed={linked === value}
            onClick={() => { setLinked(value); setPage(0) }}>{label}</button>
        ))}
      </div>
      {!data ? <Loading failed={failed} /> : (
        <>
          <Table head={['농장', '상태', '마지막 동기화', '만든 때', '모드', '게임', '농부', '관리']}>
            {data.items.map((f) => (
              <tr key={f.id}>
                <td><a href={`${SITE}/farms/${f.id}`} target="_blank" rel="noopener noreferrer"><strong>{f.name ?? '이름 없음'}</strong></a> <span className="muted small mono">{f.id.slice(0, 8)}</span></td>
                <td>{f.viaMod == null ? <span className="muted">연동 안 됨</span> : f.viaMod ? '모드 연동' : '세이브 업로드'}</td>
                <td title={f.lastReceivedAt ? when(f.lastReceivedAt) : undefined}>{f.lastReceivedAt ? formatAgo(f.lastReceivedAt, now) : '—'}</td>
                <td>{when(f.createdAt)}</td>
                <td title={f.installId ?? undefined}>{f.modVersion ?? '—'}</td>
                <td>{f.gameVersion ?? '—'}</td>
                <td>{f.farmers ?? '—'}</td>
                <td className="admin-actions">
                  <button type="button" className="link" onClick={() => onLog(f.id)}>기록</button>
                  <button type="button" className="link" onClick={() => onAction(resetKey(f))}>열쇠 재발급</button>
                  <button type="button" className="link" onClick={() => onAction(deleteFarm(f))}>삭제</button>
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={data} onPage={setPage} />
        </>
      )}
    </>
  )
}

function PostsTab({ version, onAction }: { version: number; onAction: (action: Action) => void }) {
  const [kind, setKind] = useState<'comments' | 'guides' | 'guestbook'>('comments')
  return (
    <>
      <div className="now-filter">
        {([['comments', '댓글'], ['guides', '공략'], ['guestbook', '방명록']] as const).map(([id, label]) => (
          <button key={id} type="button" className={`chip-toggle${kind === id ? ' active' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
        ))}
      </div>
      {kind === 'comments' && <CommentList version={version} onAction={onAction} />}
      {kind === 'guides' && <GuideList version={version} onAction={onAction} />}
      {kind === 'guestbook' && <GuestbookList version={version} onAction={onAction} />}
    </>
  )
}

function CommentList({ version, onAction }: { version: number; onAction: (action: Action) => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<CommentRow>>(`comments?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  if (data.total === 0) return <p className="empty">아직 댓글이 없어요.</p>
  return (
    <>
      {data.items.map((c) => (
        <article key={c.id} className="card admin-message">
          <div className="admin-message-head">
            <span className="muted small"><strong>{c.author}</strong> · {ITEM_TYPES[c.itemType] ?? c.itemType} · {c.itemName ?? c.itemId}{c.reply && ' · 답글'} · {when(c.createdAt)}</span>
            <button type="button" className="btn" onClick={() => onAction({
              title: '댓글 삭제', text: `${c.author}의 댓글을 지울까요? 되돌릴 수 없어요.`, button: '삭제', method: 'DELETE', path: `comments/${c.id}`,
            })}>삭제</button>
          </div>
          <p>{c.body}</p>
        </article>
      ))}
      <Pager page={data} onPage={setPage} />
    </>
  )
}

interface GuestbookRow { id: string; farmId: string; farmName: string | null; author: string; body: string; createdAt: string }

function GuestbookList({ version, onAction }: { version: number; onAction: (action: Action) => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<GuestbookRow>>(`guestbook?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  if (data.total === 0) return <p className="empty">아직 방명록 글이 없어요.</p>
  return (
    <>
      {data.items.map((e) => (
        <article key={e.id} className="card admin-message">
          <div className="admin-message-head">
            <span className="muted small"><strong>{e.author}</strong> · <a href={`${SITE}/farms/${e.farmId}/guestbook`} target="_blank" rel="noopener noreferrer">{e.farmName ?? '이름 없는 농장'}</a> · {when(e.createdAt)}</span>
            <button type="button" className="btn" onClick={() => onAction({
              title: '방명록 글 삭제', text: `${e.author}의 방명록 글을 지울까요? 되돌릴 수 없어요.`, button: '삭제', method: 'DELETE', path: `guestbook/${e.id}`,
            })}>삭제</button>
          </div>
          <p>{e.body}</p>
        </article>
      ))}
      <Pager page={data} onPage={setPage} />
    </>
  )
}

function GuideList({ version, onAction }: { version: number; onAction: (action: Action) => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<GuideRow>>(`guides?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  if (data.total === 0) return <p className="empty">아직 공략이 없어요.</p>
  return (
    <>
      {data.items.map((g) => (
        <article key={g.id} className="card admin-message">
          <div className="admin-message-head">
            <a href={`${SITE}/guides/${g.id}`} target="_blank" rel="noopener noreferrer"><strong>{g.title}</strong></a>
            <button type="button" className="btn" onClick={() => onAction({
              title: '공략 삭제', text: `“${g.title}” 공략과 여기에 달린 댓글 ${g.comments}개를 지울까요? 되돌릴 수 없어요.`, button: '삭제', method: 'DELETE', path: `guides/${g.id}`,
            })}>삭제</button>
          </div>
          <span className="muted small">{g.author} · {when(g.createdAt)} · 댓글 {g.comments}개</span>
          <p>{g.body}{g.body.length === 300 && '…'}</p>
        </article>
      ))}
      <Pager page={data} onPage={setPage} />
    </>
  )
}

/** 누구나 쓸 수 있는 글이라 SMAPI 로그만 링크로 만든다. */
function withLogLinks(text: string): ReactNode[] {
  return text.split(/(https:\/\/smapi\.io\/log\/[\w-]+)/).map((part, i) =>
    i % 2 === 1 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part)
}

/** 피드백의 고유 ID. 누르면 복사해서 Claude Code의 /handle-feedback에 넣을 수 있다. */
function FeedbackId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button type="button" className="admin-id" title="ID 복사" aria-label={`피드백 ID ${id} 복사`}
      onClick={() => { void navigator.clipboard.writeText(id).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }}>
      <span className="mono">{id}</span> {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  )
}

/** 답변을 쓰는 칸. 답변은 보낸 사람의 브라우저에 보이고, 이메일을 남겼으면 메일 앱으로도 보낼 수 있다. */
function FeedbackReply({ feedback: f, onReplied }: { feedback: FeedbackRow; onReplied: () => void }) {
  const [text, setText] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [failed, setFailed] = useState(false)

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!text?.trim()) return
    setWorking(true)
    setFailed(false)
    try {
      const response = await fetch(`/api/admin/feedback/${f.id}/reply`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reply: text.trim() }),
      })
      if (!response.ok) throw new Error(String(response.status))
      setText(null)
      onReplied()
    } catch {
      setFailed(true)
    } finally {
      setWorking(false)
    }
  }

  if (!f.readable && !f.email) return <span className="muted small">답변 기능이 생기기 전에 이메일 없이 보낸 피드백이라 답변을 전할 수 없어요.</span>
  if (text != null) {
    return (
      <form className="comment-form admin-reply-form" onSubmit={send}>
        <textarea value={text} rows={5} maxLength={5000} autoFocus aria-label="답변" placeholder="답변을 적어 주세요" onChange={(e) => setText(e.target.value)} />
        {failed && <p className="alert error" role="alert">저장하지 못했어요. 잠시 뒤에 다시 시도하고, 계속 안 되면 답변을 복사해 둔 뒤 새로고침해서 로그인해 주세요.</p>}
        <div className="admin-dialog-foot">
          <button type="button" className="btn" disabled={working} onClick={() => setText(null)}>취소</button>
          <button type="submit" className="btn primary" disabled={working || !text.trim()}>{working ? '저장 중…' : '답변 저장'}</button>
        </div>
      </form>
    )
  }
  return (
    <>
      {f.reply && (
        <div className="feedback-reply">
          <span className="small"><strong>답변</strong> <span className="muted">{when(f.repliedAt!)}</span></span>
          <p>{f.reply}</p>
        </div>
      )}
      <div className="admin-reply-actions">
        <button type="button" className="btn" onClick={() => setText(f.reply ?? '')}>{f.reply ? '답변 고치기' : '답변하기'}</button>
        {f.reply && f.email && (
          <a className="btn" href={`mailto:${encodeURIComponent(f.email)}?subject=${encodeURIComponent('Valley Log 피드백 답변')}&body=${encodeURIComponent(f.reply)}`}>이메일로 보내기</a>
        )}
        {!f.readable && <span className="muted small">사이트에서는 답변을 볼 수 없는 예전 피드백이에요. 저장한 뒤 이메일로 보내 주세요.</span>}
      </div>
    </>
  )
}

function FeedbackTab({ version, onReplied }: { version: number; onReplied: () => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<FeedbackRow>>(`feedback?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  if (data.total === 0) return <p className="empty">아직 받은 피드백이 없어요.</p>
  return (
    <>
      {data.items.map((f) => (
        <article key={f.id} className="card admin-message">
          <div className="admin-message-head">
            <span className="muted small">{CATEGORIES[f.category] ?? f.category} · {when(f.createdAt)}{f.page && <> · {f.page}</>}</span>
            <FeedbackId id={f.id} />
          </div>
          <p>{withLogLinks(f.body)}</p>
          {f.email && <span className="small">이메일: {f.email}</span>}
          <FeedbackReply feedback={f} onReplied={onReplied} />
        </article>
      ))}
      <Pager page={data} onPage={setPage} />
    </>
  )
}

function ModErrorsTab({ version, onAction }: { version: number; onAction: (action: Action) => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<ModErrorRow>>(`mod-errors?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  return (
    <>
      <p className="muted small">모드가 보낸 오류를 같은 것끼리 묶었어요. 마지막으로 온 지 90일이 지나면 지워져요.</p>
      {data.total === 0 && <p className="empty">받은 모드 오류가 없어요.</p>}
      {data.items.map((e) => (
        <article key={e.fingerprint} className="card admin-message">
          <div className="admin-message-head">
            <strong className="admin-error-type">{e.type}</strong>
            <button type="button" className="btn" onClick={() => onAction({
              title: '모드 오류 지우기',
              text: '해결한 오류면 목록에서 지우세요. 같은 오류가 다시 오면 또 나와요.',
              button: '지우기',
              method: 'DELETE',
              path: `mod-errors/${e.fingerprint}`,
            })}>지우기</button>
          </div>
          {e.message && <p>{e.message}</p>}
          <span className="small">농장 {count(e.farms)}곳 · {count(e.reports)}번 · 마지막 {when(e.lastAt)} <span className="muted">(처음 {when(e.firstAt)})</span></span>
          <span className="muted small">
            모드 {e.modVersions}{e.smapiVersions && <> · SMAPI {e.smapiVersions}</>}{e.gameVersions && <> · 게임 {e.gameVersions}</>}{e.systems && <> · {e.systems}</>}
          </span>
          {e.stack && (
            <details className="details">
              <summary className="small">오류 위치 보기</summary>
              <pre className="code-block">{e.stack}</pre>
            </details>
          )}
        </article>
      ))}
      {data.total > 0 && <Pager page={data} onPage={setPage} />}
    </>
  )
}

function AccessTab({ version, farm, onAll }: { version: number; farm: string | null; onAll: () => void }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<AccessRow>>(`access-log?page=${page}${farm ? `&farm=${farm}` : ''}`, version)
  return (
    <>
      <div className="now-filter">
        <span className="muted small">{farm ? <>농장 <span className="mono">{farm.slice(0, 8)}</span>의 기록</> : '최근 30일 기록이에요. 그보다 오래되면 자동으로 지워져요.'}</span>
        {farm && <button type="button" className="chip-toggle" onClick={onAll}>전체 보기</button>}
      </div>
      {!data ? <Loading failed={failed} /> : data.total === 0 ? <p className="empty">기록이 없어요.</p> : (
        <>
          <Table head={['때', '일', 'IP', '농장', '내용']}>
            {data.items.map((a) => (
              <tr key={a.id}>
                <td>{when(a.at)}</td>
                <td>{a.kind === 'FARM_CREATED' && a.detail ? '농장 생성 · 모드 다운로드' : KINDS[a.kind] ?? a.kind}</td>
                <td className="mono">{a.client}</td>
                <td className="mono">{a.farmId?.slice(0, 8) ?? '—'}</td>
                <td className="muted">{a.kind === 'SYNC_ADDRESS' ? (a.detail ? `이전: ${a.detail}` : '첫 동기화') : a.detail ?? ''}</td>
              </tr>
            ))}
          </Table>
          <Pager page={data} onPage={setPage} />
        </>
      )}
    </>
  )
}
