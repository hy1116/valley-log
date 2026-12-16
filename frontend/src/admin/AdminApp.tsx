import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { formatAgo } from '../format'

interface Summary {
  totals: { farms: number; linked: number; syncedToday: number; syncedThisWeek: number; feedback: number; comments: number; guides: number }
  days: { day: string; created: number; linked: number }[]
}
interface Page<T> { items: T[]; page: number; pageSize: number; total: number }
interface FarmRow {
  id: string
  name: string | null
  createdAt: string
  lastReceivedAt: string | null
  /** False for uploaded saves; null without data. */
  viaMod: boolean | null
  modVersion: string | null
  gameVersion: string | null
  installId: string | null
  farmers: number | null
}
interface FeedbackRow { id: string; category: string; body: string; email: string | null; page: string | null; createdAt: string }
interface AccessRow { id: number; at: string; kind: string; farmId: string | null; client: string; detail: string | null }

const TABS = [['summary', '현황'], ['farms', '농장'], ['feedback', '피드백'], ['access', '접속 기록']] as const
type Tab = (typeof TABS)[number][0]

const SITE = 'https://valleylog.hypepia.com'
const CATEGORIES: Record<string, string> = { bug: '버그', idea: '제안', other: '기타' }
const KINDS: Record<string, string> = {
  FARM_CREATED: '농장 생성', MOD_DOWNLOADED: '모드 다운로드', KEY_REPLACED: '열쇠 교체', SAVE_UPLOADED: '세이브 업로드',
  SYNC_ADDRESS: '동기화 IP', COMMENT_CREATED: '댓글 작성', COMMENT_DELETED: '댓글 삭제', GUIDE_CREATED: '공략 작성',
  GUIDE_UPDATED: '공략 수정', GUIDE_DELETED: '공략 삭제', KEY_REJECTED: '잘못된 열쇠', RATE_LIMITED: '횟수 제한',
}

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' })
const count = (n: number) => n.toLocaleString('ko-KR')

/** Loads from the operator's API; null while loading. */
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
  // What was loaded for another page or filter is not shown for this one.
  return state.path === path ? state : { path, data: null, failed: false }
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
  /** Farm the access log is narrowed to. */
  const [farm, setFarm] = useState<string | null>(null)
  return (
    <div className="admin">
      <header className="admin-head">
        <h1 className="title">Valley Log 관리자</h1>
        <nav className="now-filter" aria-label="화면">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" className={`chip-toggle${tab === id ? ' active' : ''}`} aria-pressed={tab === id}
              onClick={() => { setTab(id); setFarm(null) }}>{label}</button>
          ))}
        </nav>
        <button type="button" className="btn icon" aria-label="다시 불러오기" title="다시 불러오기" onClick={() => setVersion(version + 1)}><RefreshCw size={16} /></button>
      </header>
      <main className="stack">
        {tab === 'summary' && <SummaryTab version={version} />}
        {tab === 'farms' && <FarmsTab version={version} onLog={(id) => { setFarm(id); setTab('access') }} />}
        {tab === 'feedback' && <FeedbackTab version={version} />}
        {tab === 'access' && <AccessTab key={farm} version={version} farm={farm} onAll={() => setFarm(null)} />}
      </main>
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
  const most = Math.max(1, ...data.days.map((d) => d.created))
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
        <ol className="admin-days">
          {data.days.map((d) => (
            <li key={d.day} title={`${d.day}: ${d.created}개 생성, ${d.linked}개 연동`}>
              {d.created > 0 && <span>{d.created}</span>}
              <div className="admin-bar" style={{ height: `${(d.created / most) * 75}%` }}>
                <span style={{ height: `${d.created ? (d.linked / d.created) * 100 : 0}%` }} />
              </div>
              <span>{Number(d.day.slice(5, 7))}/{Number(d.day.slice(8))}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function Pager({ page, onPage }: { page: Page<unknown>; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(page.total / page.pageSize))
  return (
    <div className="now-filter">
      <span className="muted small">모두 {count(page.total)}개</span>
      {pages > 1 && (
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

function FarmsTab({ version, onLog }: { version: number; onLog: (farmId: string) => void }) {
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
          <Table head={['농장', '상태', '마지막 동기화', '만든 때', '모드', '게임', '농부', '기록']}>
            {data.items.map((f) => (
              <tr key={f.id}>
                <td><a href={`${SITE}/farms/${f.id}`} target="_blank" rel="noopener noreferrer"><strong>{f.name ?? '이름 없음'}</strong></a> <span className="muted small mono">{f.id.slice(0, 8)}</span></td>
                <td>{f.viaMod == null ? <span className="muted">연동 안 됨</span> : f.viaMod ? '모드 연동' : '세이브 업로드'}</td>
                <td title={f.lastReceivedAt ? when(f.lastReceivedAt) : undefined}>{f.lastReceivedAt ? formatAgo(f.lastReceivedAt, now) : '—'}</td>
                <td>{when(f.createdAt)}</td>
                <td title={f.installId ?? undefined}>{f.modVersion ?? '—'}</td>
                <td>{f.gameVersion ?? '—'}</td>
                <td>{f.farmers ?? '—'}</td>
                <td><button type="button" className="link" onClick={() => onLog(f.id)}>보기</button></td>
              </tr>
            ))}
          </Table>
          <Pager page={data} onPage={setPage} />
        </>
      )}
    </>
  )
}

function FeedbackTab({ version }: { version: number }) {
  const [page, setPage] = useState(0)
  const { data, failed } = useAdmin<Page<FeedbackRow>>(`feedback?page=${page}`, version)
  if (!data) return <Loading failed={failed} />
  if (data.total === 0) return <p className="empty">아직 받은 피드백이 없어요.</p>
  return (
    <>
      {data.items.map((f) => (
        <article key={f.id} className="card admin-message">
          <span className="muted small">{CATEGORIES[f.category] ?? f.category} · {when(f.createdAt)}{f.page && <> · {f.page}</>}</span>
          <p>{f.body}</p>
          {f.email && <span className="small">답장: {f.email}</span>}
        </article>
      ))}
      <Pager page={data} onPage={setPage} />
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
                <td>{KINDS[a.kind] ?? a.kind}</td>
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
