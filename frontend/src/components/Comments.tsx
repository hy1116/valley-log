import { MessageSquare, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, api, type Comment, type CommentItemType } from '../api'
import { formatAgo } from '../format'
import { dropOwnerToken, useOwnerTokens } from '../owners'
import { loadRecentFarms } from '../recentFarms'

const TOKENS_KEY = 'valleylog.commentTokens'
const MAX_BODY = 1000

/** 이 브라우저에서 쓴 댓글의 삭제 토큰, 댓글 id별. */
function loadTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function saveTokens(tokens: Record<string, string>) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
}

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '댓글을 너무 빨리 쓰고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '내용을 확인해 주세요.'
    if (e.status === 409) return '아직 게임 데이터가 없는 농장이에요. 게임과 연동한 뒤에 쓸 수 있어요.'
    if (e.status === 403) return '이 브라우저에서 쓴 댓글만 지울 수 있어요.'
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** 카탈로그 항목에 달린 댓글. 모든 농장이 함께 보고, 농장 주인으로 확인된 브라우저에서만 농장 이름으로 쓸 수 있다. */
export default function Comments({ itemType, itemId, placeholder = '잡는 팁, 얻는 곳, 메모를 남겨 보세요' }: {
  itemType: CommentItemType
  itemId: string
  placeholder?: string
}) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  // 공략 게시판은 농장 밖에서도 열려서, 그때는 farmId가 없다.
  const { farmId: pageFarm } = useParams()
  const owners = useOwnerTokens()
  const farmIds = Object.keys(owners)
  const [chosen, setChosen] = useState<string | null>(null)
  // 보고 있는 농장의 주인이면 그 농장으로, 친구 농장을 구경하는 중이면 자기 농장으로 쓴다.
  const farmId = [chosen, pageFarm, farmIds[0]].find((id) => id && owners[id])
  const [recent] = useState(loadRecentFarms)
  const farmName = (id: string) => recent.find((f) => f.id === id)?.name ?? `내 농장 (${id.slice(0, 8)})`
  const [body, setBody] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tokens, setTokens] = useState(loadTokens)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    // 부모가 아이템마다 이 컴포넌트에 key를 주므로, 아이템마다 상태가 새로 시작된다.
    let active = true
    api.getComments(itemType, itemId)
      .then((list) => active && setComments(list))
      .catch(() => active && setLoadError(true))
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [itemType, itemId])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!farmId || !body.trim()) return
    setWorking(true)
    setError(null)
    try {
      const created = await api.postComment(itemType, itemId, farmId, owners[farmId], body.trim())
      const next = { ...tokens, [created.comment.id]: created.deleteToken }
      saveTokens(next)
      setTokens(next)
      setComments((list) => [created.comment, ...(list ?? [])])
      setBody('')
      setNow(Date.now())
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // 그 사이에 농장 열쇠가 바뀌었다.
        dropOwnerToken(farmId)
        setError('주인 확인이 풀렸어요. 내 농장의 방명록 탭에서 농장 열쇠로 다시 확인해 주세요.')
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setWorking(false)
    }
  }

  const remove = async (id: string) => {
    const token = tokens[id]
    if (!token || !window.confirm('이 댓글을 지울까요?')) return
    setError(null)
    try {
      await api.deleteComment(id, token)
      const rest = { ...tokens }
      delete rest[id]
      saveTokens(rest)
      setTokens(rest)
      setComments((list) => list?.filter((c) => c.id !== id) ?? null)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section className="stack comments">
      <div className="section-title">
        <h3 className="group-title"><MessageSquare size={15} /> 댓글 {comments ? comments.length : ''}</h3>
        <span className="muted small">모든 농장에 함께 보이는 댓글이에요</span>
      </div>

      {farmId ? (
        <form className="card comment-form" onSubmit={submit}>
          {farmIds.length > 1 ? (
            <label className="select">
              <select value={farmId} aria-label="댓글을 쓸 농장" onChange={(e) => setChosen(e.target.value)}>
                {farmIds.map((id) => <option key={id} value={id}>{farmName(id)}</option>)}
              </select>
            </label>
          ) : <span className="comment-author-name">{farmName(farmId)}</span>}
          <textarea
            value={body}
            maxLength={MAX_BODY}
            rows={3}
            placeholder={placeholder}
            aria-label="댓글 내용"
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="comment-form-foot">
            <span className="muted small">농장 이름이 함께 보여요 · {body.length} / {MAX_BODY}</span>
            <button type="submit" className="btn primary" disabled={working || !body.trim()}>
              {working ? '등록 중…' : '댓글 쓰기'}
            </button>
          </div>
        </form>
      ) : (
        <p className="card muted small">
          댓글은 농장 주인으로 확인된 브라우저에서 쓸 수 있어요.{' '}
          {pageFarm
            ? <>내 농장이라면 <Link to={`/farms/${pageFarm}/guestbook`}>방명록 탭</Link>에서 농장 열쇠로 확인해 주세요.</>
            : '내 농장의 방명록 탭에서 농장 열쇠로 확인해 주세요.'}
        </p>
      )}
      {error && <p className="alert error">{error}</p>}

      {loadError && <p className="muted">댓글을 불러오지 못했어요.</p>}
      {comments && comments.length === 0 && <p className="muted">아직 댓글이 없어요.</p>}
      {comments && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div className="comment-meta">
                <span className="comment-author-name">{c.author}</span>
                <span className="muted small" title={new Date(c.createdAt).toLocaleString('ko-KR')}>{formatAgo(c.createdAt, now)}</span>
                {tokens[c.id] && (
                  <button type="button" className="comment-delete" onClick={() => remove(c.id)} aria-label="댓글 삭제">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <p className="comment-body">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
