import { MessageSquare, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api, type Comment, type CommentItemType } from '../api'
import { formatAgo } from '../format'
import { AUTHOR_KEY } from '../guides'

const TOKENS_KEY = 'valleylog.commentTokens'
const MAX_AUTHOR = 30
const MAX_BODY = 1000

/** Delete tokens of comments written in this browser, by comment id. */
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
    if (e.status === 400) return '닉네임과 내용을 확인해 주세요.'
    if (e.status === 403) return '이 브라우저에서 쓴 댓글만 지울 수 있어요.'
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** Comments on a catalog entry, shared by every farm. */
export default function Comments({ itemType, itemId, placeholder = '잡는 팁, 얻는 곳, 메모를 남겨 보세요' }: {
  itemType: CommentItemType
  itemId: string
  placeholder?: string
}) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [author, setAuthor] = useState(() => localStorage.getItem(AUTHOR_KEY) ?? '')
  const [body, setBody] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tokens, setTokens] = useState(loadTokens)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    // The parent keys this component by item, so state starts fresh for each item.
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
    if (!author.trim() || !body.trim()) return
    setWorking(true)
    setError(null)
    try {
      const created = await api.postComment(itemType, itemId, author.trim(), body.trim())
      localStorage.setItem(AUTHOR_KEY, author.trim())
      const next = { ...tokens, [created.comment.id]: created.deleteToken }
      saveTokens(next)
      setTokens(next)
      setComments((list) => [created.comment, ...(list ?? [])])
      setBody('')
      setNow(Date.now())
    } catch (err) {
      setError(errorMessage(err))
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

      <form className="card comment-form" onSubmit={submit}>
        <input
          className="comment-author"
          value={author}
          maxLength={MAX_AUTHOR}
          placeholder="닉네임"
          aria-label="닉네임"
          onChange={(e) => setAuthor(e.target.value)}
        />
        <textarea
          value={body}
          maxLength={MAX_BODY}
          rows={3}
          placeholder={placeholder}
          aria-label="댓글 내용"
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="comment-form-foot">
          <span className="muted small">{body.length} / {MAX_BODY}</span>
          <button type="submit" className="btn primary" disabled={working || !author.trim() || !body.trim()}>
            {working ? '등록 중…' : '댓글 쓰기'}
          </button>
        </div>
      </form>
      {error && <p className="alert error">{error}</p>}

      {loadError && <p className="muted">댓글을 불러오지 못했어요.</p>}
      {comments && comments.length === 0 && <p className="muted">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>}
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
