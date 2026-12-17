import { NotebookPen, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api, type GameDate, type Guestbook as GuestbookData, type GuestbookEntry } from '../api'
import { formatAgo, formatGameDate } from '../format'
import { loadEntryTokens, saveEntryToken } from '../guestbook'
import { dropOwnerToken, useOwnerToken } from '../owners'
import { WRITER_LOST, WRITER_WITHOUT_DATA, useWriter } from '../useWriter'
import WriterName, { NoWriter } from './WriterName'

const MAX_BODY = 300
/** 처음에 보여 주는 글 수. 개요가 길어지지 않게 한다. */
const FIRST = 5

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '글을 너무 빨리 쓰고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '내용을 확인해 주세요.'
    if (e.status === 422) return WRITER_WITHOUT_DATA
    if (e.status === 404) return '이미 지워진 글이에요. 새로고침해 주세요.'
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** 개요 맨 아래에 있는, 방문자가 농장 주인에게 남긴 글. {@code date}는 농장의 지금 게임 속 날짜다. */
export default function Guestbook({ farmId, date }: { farmId: string; date: GameDate }) {
  const [book, setBook] = useState<GuestbookData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const owner = useOwnerToken(farmId)
  const [tokens, setTokens] = useState(loadEntryTokens)
  const writer = useWriter()
  const [body, setBody] = useState('')
  const [all, setAll] = useState(false)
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

  /** 변경을 한 번에 하나씩 처리하고, 실패하면 이유를 알려 준다. {@code drop}은 서버가 더는 받지 않는 토큰을 버린다. */
  const change = async (action: () => Promise<void>, drop = () => dropOwnerToken(farmId)) => {
    setWorking(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // 그 사이에 농장 열쇠가 바뀌었다.
        drop()
        setError(WRITER_LOST)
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
    if (!writer || !body.trim()) return
    void change(async () => {
      const { entry, deleteToken } = await api.writeGuestbook(farmId, writer.farmId, writer.token, body.trim())
      saveEntryToken(entry.id, deleteToken)
      setTokens(loadEntryTokens())
      setBook((b) => b && { ...b, entries: [entry, ...b.entries] })
      setBody('')
      setNow(Date.now())
    }, writer.drop)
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
  // 주인은 닫힌 방명록을 다시 열 수 있어야 한다.
  if (!book || (book.closed && book.entries.length === 0 && !owner)) return null

  return (
    <section className="stack guestbook">
      <div className="section-title">
        <h2 className="title-sm"><NotebookPen size={16} className="inline-icon" />방명록 <span className="muted">{book.entries.length > 0 && book.entries.length}</span></h2>
        {owner && (
          <button type="button" className="btn" disabled={working} onClick={() => setClosed(!book.closed)}>
            {book.closed ? '방명록 열기' : '방명록 닫기'}
          </button>
        )}
      </div>

      {book.closed ? (
        <p className="card muted">{owner ? '방명록을 닫아 두었어요. 남은 글은 계속 보이고, 새 글은 쓸 수 없어요.' : '농장 주인이 방명록을 닫아 두어서 새 글은 쓸 수 없어요.'}</p>
      ) : !writer ? <NoWriter /> : (
        <form className="card comment-form" onSubmit={submit}>
          <WriterName writer={writer} />
          <textarea value={body} maxLength={MAX_BODY} rows={3} placeholder="농장을 구경한 소감을 한마디 남겨 보세요" aria-label="방명록 내용"
            onChange={(e) => setBody(e.target.value)} />
          <p className="muted small">농장 주소를 아는 사람은 누구나 볼 수 있어요. 농장의 지금 날짜({formatGameDate(date)})가 함께 남아요.</p>
          <div className="comment-form-foot">
            <span className="muted small">{body.length} / {MAX_BODY}</span>
            <button type="submit" className="btn primary" disabled={working || !body.trim()}>
              {working ? '처리 중…' : '남기기'}
            </button>
          </div>
        </form>
      )}
      {error && <p className="alert error" role="alert">{error}</p>}

      {book.entries.length === 0 && !book.closed && <p className="muted">아직 다녀간 사람이 없어요.</p>}
      {book.entries.length > 0 && (
        <ul className="comment-list">
          {(all ? book.entries : book.entries.slice(0, FIRST)).map((entry) => (
            <Entry key={entry.id} entry={entry} now={now}
              onRemove={owner || tokens[entry.id] ? () => remove(entry.id) : undefined} disabled={working} />
          ))}
        </ul>
      )}
      {!all && book.entries.length > FIRST && (
        <div><button type="button" className="btn" onClick={() => setAll(true)}>{book.entries.length - FIRST}개 더 보기</button></div>
      )}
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
          <button type="button" className="comment-delete" disabled={disabled} onClick={onRemove} aria-label={`${entry.author}의 글 삭제`}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
      <p className="comment-body">{entry.body}</p>
    </li>
  )
}
