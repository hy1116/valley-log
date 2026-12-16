import { ArrowRight, NotebookPen, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError, api, type GameDate, type Guestbook as GuestbookData, type GuestbookEntry } from '../api'
import { formatAgo, formatGameDate } from '../format'
import { claimGuestbook, dropOwnerToken, loadEntryTokens, ownerToken, saveEntryToken } from '../guestbook'
import { AUTHOR_KEY } from '../guides'

const MAX_AUTHOR = 30
const MAX_BODY = 300
const PREVIEW = 2

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '글을 너무 빨리 쓰고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '닉네임과 내용을 확인해 주세요.'
    if (e.status === 404) return '이미 지워진 글이에요. 새로고침해 주세요.'
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** What visitors wrote to the farm's owner. {@code date} is the farm's in-game date now. */
export default function Guestbook({ farmId, date }: { farmId: string; date: GameDate }) {
  const [book, setBook] = useState<GuestbookData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [owner, setOwner] = useState(() => ownerToken(farmId))
  const [tokens, setTokens] = useState(loadEntryTokens)
  const [author, setAuthor] = useState(() => localStorage.getItem(AUTHOR_KEY) ?? '')
  const [body, setBody] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    api.getGuestbook(farmId)
      .then((loaded) => active && setBook(loaded))
      .catch(() => active && setLoadError(true))
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [farmId])

  /** Runs one change at a time and says what went wrong. */
  const change = async (action: () => Promise<void>) => {
    setWorking(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // The farm's key was replaced since.
        dropOwnerToken(farmId)
        setOwner(null)
        setError('주인 확인이 풀렸어요. 아래에서 농장 열쇠로 다시 확인해 주세요.')
      } else if (err instanceof ApiError && err.status === 409) {
        setBook((b) => b && { ...b, closed: true })
        setError('농장 주인이 방명록을 닫았어요.')
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setWorking(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!author.trim() || !body.trim()) return
    void change(async () => {
      const { entry, deleteToken } = await api.writeGuestbook(farmId, author.trim(), body.trim())
      localStorage.setItem(AUTHOR_KEY, author.trim())
      saveEntryToken(entry.id, deleteToken)
      setTokens(loadEntryTokens())
      setBook((b) => b && { ...b, entries: [entry, ...b.entries] })
      setBody('')
      setNow(Date.now())
    })
  }

  const remove = (id: string) => {
    if (!window.confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return
    void change(async () => {
      await api.deleteGuestbookEntry(farmId, id, tokens[id], owner ?? undefined)
      saveEntryToken(id, null)
      setTokens(loadEntryTokens())
      setBook((b) => b && { ...b, entries: b.entries.filter((entry) => entry.id !== id) })
    })
  }

  const setClosed = (closed: boolean) => change(async () => {
    await api.setGuestbookClosed(farmId, closed, owner!)
    setBook((b) => b && { ...b, closed })
  })

  if (loadError) return <p className="empty">방명록을 불러오지 못했어요. 잠시 뒤에 새로고침해 주세요.</p>
  if (!book) return <p className="empty">방명록을 불러오는 중…</p>

  return (
    <section className="stack guestbook">
      <div className="section-title">
        <h2 className="title-sm">방명록 <span className="muted">{book.entries.length > 0 && book.entries.length}</span></h2>
        {owner && (
          <button type="button" className="btn" disabled={working} onClick={() => setClosed(!book.closed)}>
            {book.closed ? '방명록 열기' : '방명록 닫기'}
          </button>
        )}
      </div>

      {book.closed ? (
        <p className="card muted">{owner ? '방명록을 닫아 두었어요. 남은 글은 계속 보이고, 새 글은 쓸 수 없어요.' : '농장 주인이 방명록을 닫아 두어서 새 글은 쓸 수 없어요.'}</p>
      ) : (
        <form className="card comment-form" onSubmit={submit}>
          <input className="comment-author" value={author} maxLength={MAX_AUTHOR} placeholder="닉네임" aria-label="닉네임"
            onChange={(e) => setAuthor(e.target.value)} />
          <textarea value={body} maxLength={MAX_BODY} rows={3} placeholder="농장을 구경한 소감을 한마디 남겨 보세요" aria-label="방명록 내용"
            onChange={(e) => setBody(e.target.value)} />
          <p className="muted small">농장 주소를 아는 사람은 누구나 볼 수 있어요. 농장의 지금 날짜({formatGameDate(date)})가 함께 남아요.</p>
          <div className="comment-form-foot">
            <span className="muted small">{body.length} / {MAX_BODY}</span>
            <button type="submit" className="btn primary" disabled={working || !author.trim() || !body.trim()}>
              {working ? '처리 중…' : '남기기'}
            </button>
          </div>
        </form>
      )}
      {error && <p className="alert error" role="alert">{error}</p>}

      {book.entries.length === 0 && !book.closed && <p className="muted">아직 다녀간 사람이 없어요. 첫 글을 남겨 보세요.</p>}
      {book.entries.length > 0 && (
        <ul className="comment-list">
          {book.entries.map((entry) => (
            <Entry key={entry.id} entry={entry} now={now}
              onRemove={owner || tokens[entry.id] ? () => remove(entry.id) : undefined} disabled={working} />
          ))}
        </ul>
      )}

      {!owner && <ClaimOwner farmId={farmId} onClaimed={(token) => { setOwner(token); setError(null) }} />}
    </section>
  )
}

function Entry({ entry, now, onRemove, disabled }: { entry: GuestbookEntry; now: number; onRemove?: () => void; disabled?: boolean }) {
  return (
    <li className="comment">
      <div className="comment-meta">
        <span className="comment-author-name">{entry.author}</span>
        <span className="muted small">
          {formatGameDate(entry.date)}에 다녀감 · <span title={new Date(entry.createdAt).toLocaleString('ko-KR')}>{formatAgo(entry.createdAt, now)}</span>
        </span>
        {onRemove && (
          <button type="button" className="comment-delete" disabled={disabled} onClick={onRemove} aria-label={`${entry.author}님의 글 삭제`}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
      <p className="comment-body">{entry.body}</p>
    </li>
  )
}

/** For owners whose browser does not know them yet: farms made before guestbooks, or another device. */
function ClaimOwner({ farmId, onClaimed }: { farmId: string; onClaimed: (token: string) => void }) {
  const [key, setKey] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function claim(e: FormEvent) {
    e.preventDefault()
    setWorking(true)
    setError(null)
    try {
      onClaimed(await claimGuestbook(farmId, key.trim()))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401
        ? '이 농장의 열쇠가 아니에요. config.json의 IngestToken 값을 확인해 주세요.'
        : '확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      setWorking(false)
    }
  }

  return (
    <details className="details card">
      <summary>농장 주인인가요?</summary>
      <form className="stack-sm details-body" onSubmit={claim}>
        <p className="muted small">농장 열쇠로 한 번만 확인하면 이 브라우저에서 글을 지우거나 방명록을 닫을 수 있어요. 열쇠는 브라우저에 저장하지 않아요.</p>
        <label className="field">
          <span className="small">농장 열쇠 <span className="muted">(Mods/ValleyLog/config.json의 IngestToken 값)</span></span>
          <input type="password" value={key} autoComplete="off" spellCheck={false} placeholder="vl_…" onChange={(e) => setKey(e.target.value)} />
        </label>
        <div><button type="submit" className="btn" disabled={working || !key.trim().startsWith('vl_')}>{working ? '확인 중…' : '확인'}</button></div>
        {error && <p className="alert error" role="alert">{error}</p>}
      </form>
    </details>
  )
}

/** The latest entries on the overview. Left out while closed and empty, or if it cannot be loaded: it is an extra there. */
export function GuestbookPreview({ farmId, to }: { farmId: string; to: string }) {
  const [book, setBook] = useState<GuestbookData | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    api.getGuestbook(farmId).then((loaded) => {
      if (!active) return
      setBook(loaded)
      setNow(Date.now())
    }).catch(() => {})
    return () => { active = false }
  }, [farmId])

  if (!book || (book.closed && book.entries.length === 0)) return null
  return (
    <section className="card stack-sm">
      <div className="section-title">
        <h2 className="title-sm"><NotebookPen size={16} className="inline-icon" />방명록</h2>
        <Link to={to} className="back-link">{book.closed ? '모두 보기' : '한마디 남기기'} <ArrowRight size={14} /></Link>
      </div>
      {book.entries.length === 0
        ? <p className="muted small">아직 다녀간 사람이 없어요.</p>
        : <ul className="comment-list">{book.entries.slice(0, PREVIEW).map((entry) => <Entry key={entry.id} entry={entry} now={now} />)}</ul>}
    </section>
  )
}
