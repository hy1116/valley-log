import { CornerDownRight, MessageSquare, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api, type Comment, type CommentItemType } from '../api'
import { formatAgo } from '../format'
import { WRITER_LOST, WRITER_WITHOUT_DATA, useWriter, type Writer } from '../useWriter'
import WriterName, { NoWriter } from './WriterName'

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
    if (e.status === 404) return '이미 지워진 댓글이에요. 새로고침해 주세요.'
    if (e.status === 422) return WRITER_WITHOUT_DATA
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** 카탈로그 항목이나 공략에 달린 댓글과 답글. 모든 농장이 함께 보고, 농장 주인의 브라우저에서만 농장 이름으로 쓸 수 있다. */
export default function Comments({ itemType, itemId, placeholder = '잡는 팁, 얻는 곳, 메모를 남겨 보세요' }: {
  itemType: CommentItemType
  itemId: string
  placeholder?: string
}) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const writer = useWriter()
  /** 답글을 쓰고 있는 댓글. */
  const [replyTo, setReplyTo] = useState<string | null>(null)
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

  /** @returns 썼는지. 실패하면 쓰던 내용을 남겨 둔다. */
  const post = async (body: string, parentId: string | null) => {
    if (!writer) return false
    setError(null)
    try {
      const { comment, deleteToken } = await api.postComment(itemType, itemId, writer.farmId, writer.token, body, parentId)
      const next = { ...loadTokens(), [comment.id]: deleteToken }
      saveTokens(next)
      setTokens(next)
      setComments((list) => parentId
        ? (list ?? []).map((c) => (c.id === parentId ? { ...c, replies: [...c.replies, comment] } : c))
        : [comment, ...(list ?? [])])
      setReplyTo(null)
      setNow(Date.now())
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        writer.drop()
        setError(WRITER_LOST)
      } else {
        setError(errorMessage(err))
      }
      return false
    }
  }

  const remove = async (id: string) => {
    if (!tokens[id] || !window.confirm('이 댓글을 지울까요?')) return
    setError(null)
    try {
      await api.deleteComment(id, tokens[id])
      const rest = loadTokens()
      delete rest[id]
      saveTokens(rest)
      setTokens(rest)
      // 답글이 있으면 자리가 남고, 마지막 답글이면 지운 원댓글도 사라진다. 어떻게 됐는지는 서버가 안다.
      setComments(await api.getComments(itemType, itemId))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const total = comments?.reduce((sum, c) => sum + (c.deleted ? 0 : 1) + c.replies.length, 0)
  const meta = (c: Comment) => (
    <div className="comment-meta">
      <span className="comment-author-name">{c.author}</span>
      <span className="muted small" title={new Date(c.createdAt).toLocaleString('ko-KR')}>{formatAgo(c.createdAt, now)}</span>
      {tokens[c.id] && (
        <button type="button" className="comment-delete" onClick={() => remove(c.id)} aria-label="댓글 삭제">
          <Trash2 size={14} />
        </button>
      )}
    </div>
  )

  return (
    <section className="stack comments">
      <div className="section-title">
        <h3 className="group-title"><MessageSquare size={15} /> 댓글 {total ?? ''}</h3>
        <span className="muted small">모든 농장에 함께 보이는 댓글이에요</span>
      </div>

      {writer
        ? <CommentForm writer={writer} label="댓글 쓰기" placeholder={placeholder} onPost={(body) => post(body, null)} />
        : <NoWriter />}
      {error && <p className="alert error" role="alert">{error}</p>}

      {loadError && <p className="muted">댓글을 불러오지 못했어요.</p>}
      {comments && comments.length === 0 && <p className="muted">아직 댓글이 없어요.</p>}
      {comments && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              {c.deleted ? <p className="muted">지워진 댓글이에요.</p> : (
                <>
                  {meta(c)}
                  <p className="comment-body">{c.body}</p>
                  {writer && (
                    <button type="button" className="comment-reply" aria-expanded={replyTo === c.id}
                      onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>{replyTo === c.id ? '답글 취소' : '답글 쓰기'}</button>
                  )}
                </>
              )}
              {(c.replies.length > 0 || (writer && replyTo === c.id)) && (
                <ul className="comment-replies">
                  {c.replies.map((r) => (
                    <li key={r.id}>
                      <CornerDownRight size={14} aria-label="답글" />
                      <div>{meta(r)}<p className="comment-body">{r.body}</p></div>
                    </li>
                  ))}
                  {writer && replyTo === c.id && (
                    <li>
                      <CornerDownRight size={14} aria-hidden />
                      <CommentForm writer={writer} label="답글 쓰기" placeholder={`${c.author}에 답글을 남겨 보세요`} autoFocus
                        onPost={(body) => post(body, c.id)} />
                    </li>
                  )}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function CommentForm({ writer, label, placeholder, autoFocus, onPost }: {
  writer: Writer
  label: string
  placeholder: string
  autoFocus?: boolean
  onPost: (body: string) => Promise<boolean>
}) {
  const [body, setBody] = useState('')
  const [working, setWorking] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    setWorking(true)
    if (await onPost(body.trim())) setBody('')
    setWorking(false)
  }

  return (
    <form className="card comment-form" onSubmit={submit}>
      <WriterName writer={writer} />
      <textarea value={body} maxLength={MAX_BODY} rows={3} placeholder={placeholder} aria-label={`${label} 내용`} autoFocus={autoFocus}
        onChange={(e) => setBody(e.target.value)} />
      <div className="comment-form-foot">
        <span className="muted small">{body.length} / {MAX_BODY}</span>
        <button type="submit" className="btn primary" disabled={working || !body.trim()}>{working ? '등록 중…' : label}</button>
      </div>
    </form>
  )
}
