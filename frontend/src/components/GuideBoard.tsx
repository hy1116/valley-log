import { ArrowLeft, MessageSquare, Pencil, PenLine, Search, Trash2 } from 'lucide-react'
import { Fragment, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError, api, type Guide, type GuidePage } from '../api'
import { formatAgo } from '../format'
import { GUIDE_CATEGORIES, MAX_GUIDE_BODY, MAX_TITLE, categoryLabel, loadGuideTokens, saveGuideToken } from '../guides'
import { WRITER_LOST, WRITER_WITHOUT_DATA, useWriter } from '../useWriter'
import Comments from './Comments'
import WriterName, { NoWriter } from './WriterName'

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '글을 너무 빨리 쓰고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '분류, 제목, 내용을 확인해 주세요.'
    if (e.status === 403) return '이 브라우저에서 쓴 글만 고치거나 지울 수 있어요.'
    if (e.status === 422) return WRITER_WITHOUT_DATA
    if (e.status === 404) return '글을 찾을 수 없어요. 지워졌을 수 있어요.'
  }
  return '요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/**
 * 모든 농장이 함께 쓰는 공략 게시판. {@code base}는 게시판 경로다. {@code guideId}는 공략 id이거나,
 * 글쓰기 화면이면 "new"이고, 목록이면 없다.
 */
export default function GuideBoard({ base, guideId }: { base: string; guideId?: string }) {
  const [params] = useSearchParams()
  if (guideId === 'new') return <GuideEditor base={base} />
  if (guideId && params.has('edit')) return <GuideEditor key={guideId} base={base} guideId={guideId} />
  if (guideId) return <GuideView key={guideId} base={base} guideId={guideId} />
  return <GuideList base={base} />
}

function GuideList({ base }: { base: string }) {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const q = params.get('q') ?? ''
  const page = Math.max(0, Number(params.get('page')) || 0)
  const [query, setQuery] = useState(q)
  const [result, setResult] = useState<GuidePage | null>(null)
  const [failed, setFailed] = useState(false)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    api.listGuides(category, q, page).then(
      (r) => { if (active) { setResult(r); setFailed(false) } },
      () => active && setFailed(true))
    return () => { active = false }
  }, [category, q, page])

  const go = (next: { category?: string; q?: string; page?: number }) => {
    const merged = { category, q, page: 0, ...next }
    const search = new URLSearchParams()
    if (merged.category) search.set('category', merged.category)
    if (merged.q) search.set('q', merged.q)
    if (merged.page) search.set('page', String(merged.page))
    setParams(search)
  }
  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1

  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">공략 게시판</h2>
          <Link to={`${base}/new`} className="btn primary"><PenLine size={15} /> 글쓰기</Link>
        </div>
        <form className="search" onSubmit={(e) => { e.preventDefault(); go({ q: query.trim() }) }} role="search">
          <Search size={16} aria-hidden />
          <input type="search" value={query} placeholder="제목·내용 검색" onChange={(e) => setQuery(e.target.value)} />
        </form>
        <div className="now-filter">
          {[['', '전체'], ...GUIDE_CATEGORIES].map(([id, label]) => (
            <button key={id} type="button" className={`chip-toggle${category === id ? ' active' : ''}`} aria-pressed={category === id}
              onClick={() => go({ category: id })}>{label}</button>
          ))}
        </div>
        <p className="muted small">모든 농장에 함께 보이는 게시판이에요. 쓴 글은 이 브라우저에서만 고치거나 지울 수 있어요.</p>
      </div>

      {failed && <p className="empty">글 목록을 불러오지 못했어요.</p>}
      {!result && !failed && <p className="empty">불러오는 중…</p>}
      {result && result.items.length === 0 && (
        <p className="empty">{q || category ? '조건에 맞는 글이 없어요.' : '아직 글이 없어요. 첫 공략을 남겨 보세요.'}</p>
      )}
      {result && result.items.length > 0 && (
        <ul className="guide-list">
          {result.items.map((g) => (
            <li key={g.id}>
              <Link to={`${base}/${g.id}`} className="guide-row">
                <span className="guide-row-title">
                  <span className="tag">{categoryLabel(g.category)}</span>
                  <span className="guide-title-text">{g.title}</span>
                  {g.comments > 0 && <span className="guide-comments"><MessageSquare size={13} /> {g.comments}</span>}
                </span>
                <span className="muted small">{g.author} · {formatAgo(g.createdAt, now)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {result && pages > 1 && (
        <div className="pager">
          <button type="button" className="btn" disabled={page === 0} onClick={() => go({ page: page - 1 })}>이전</button>
          <span className="muted small">{page + 1} / {pages}</span>
          <button type="button" className="btn" disabled={page + 1 >= pages} onClick={() => go({ page: page + 1 })}>다음</button>
        </div>
      )}
    </section>
  )
}

/** 일반 글에서 http(s) 주소만 누를 수 있는 링크로 만든다. */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) =>
    i % 2 === 1
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc">{part}</a>
      : <Fragment key={i}>{part}</Fragment>)
}

function GuideView({ base, guideId }: { base: string; guideId: string }) {
  const navigate = useNavigate()
  const [guide, setGuide] = useState<Guide | null>(null)
  const [error, setError] = useState<string | null>(null)
  const token = loadGuideTokens()[guideId]
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    api.getGuide(guideId).then((g) => active && setGuide(g), (e) => active && setError(errorMessage(e)))
    return () => { active = false }
  }, [guideId])

  const remove = async () => {
    if (!token || !window.confirm('이 글을 지울까요? 댓글도 함께 지워져요.')) return
    try {
      await api.deleteGuide(guideId, token)
      saveGuideToken(guideId, null)
      navigate(base)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <article className="stack">
      <Link to={base} className="back-link muted small"><ArrowLeft size={14} /> 목록으로</Link>
      {error && <p className="alert error">{error}</p>}
      {!guide && !error && <p className="empty">불러오는 중…</p>}
      {guide && (
        <>
          <header className="guide-head">
            <span className="tag">{categoryLabel(guide.category)}</span>
            <h2 className="guide-title">{guide.title}</h2>
            <div className="guide-meta">
              <span className="muted small">
                {guide.author} · <span title={new Date(guide.createdAt).toLocaleString('ko-KR')}>{formatAgo(guide.createdAt, now)}</span>
                {guide.updatedAt !== guide.createdAt && <> · 수정됨</>}
              </span>
              {token && (
                <span className="guide-actions">
                  <Link to={`${base}/${guideId}?edit`} className="btn"><Pencil size={14} /> 수정</Link>
                  <button type="button" className="btn" onClick={remove}><Trash2 size={14} /> 삭제</button>
                </span>
              )}
            </div>
          </header>
          <div className="guide-body"><Linked text={guide.body} /></div>
          <Comments itemType="guides" itemId={guideId} placeholder="질문이나 덧붙일 팁을 남겨 보세요" />
        </>
      )}
    </article>
  )
}

function GuideEditor({ base, guideId }: { base: string; guideId?: string }) {
  const navigate = useNavigate()
  const token = guideId ? loadGuideTokens()[guideId] : undefined
  const [loaded, setLoaded] = useState(!guideId)
  const [category, setCategory] = useState('general')
  const [title, setTitle] = useState('')
  /** 고치는 글의 글쓴이. 새 글이면 비어 있다. */
  const [author, setAuthor] = useState('')
  const writer = useWriter()
  const [body, setBody] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(guideId && !token ? '이 브라우저에서 쓴 글만 고칠 수 있어요.' : null)

  useEffect(() => {
    if (!guideId || !token) return
    api.getGuide(guideId).then((g) => {
      setCategory(g.category)
      setTitle(g.title)
      setAuthor(g.author)
      setBody(g.body)
      setLoaded(true)
    }, (e) => setError(errorMessage(e)))
  }, [guideId, token])

  const ready = loaded && title.trim() && body.trim()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready) return
    setWorking(true)
    setError(null)
    try {
      if (guideId && token) {
        await api.updateGuide(guideId, token, { category, title: title.trim(), body: body.trim() })
        navigate(`${base}/${guideId}`)
      } else if (writer) {
        const created = await api.createGuide({ category, title: title.trim(), farmId: writer.farmId, body: body.trim() }, writer.token)
        saveGuideToken(created.guide.id, created.editToken)
        navigate(`${base}/${created.guide.id}`, { replace: true })
      }
    } catch (err) {
      if (!guideId && err instanceof ApiError && err.status === 403) {
        writer?.drop()
        setError(WRITER_LOST)
      } else {
        setError(errorMessage(err))
      }
      setWorking(false)
    }
  }

  return (
    <section className="stack">
      <Link to={guideId ? `${base}/${guideId}` : base} className="back-link muted small"><ArrowLeft size={14} /> {guideId ? '글로 돌아가기' : '목록으로'}</Link>
      <h2 className="title-sm">{guideId ? '공략 수정' : '공략 쓰기'}</h2>
      {error && <p className="alert error">{error}</p>}
      {!guideId && !writer && <NoWriter />}
      {(guideId ? token : writer) && (
        <form className="card guide-form" onSubmit={submit}>
          <div className="guide-form-row">
            <label className="select">
              <select value={category} aria-label="분류" onChange={(e) => setCategory(e.target.value)}>
                {GUIDE_CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            {guideId ? <span className="comment-author-name">{author}</span> : writer && <WriterName writer={writer} />}
          </div>
          <input value={title} maxLength={MAX_TITLE} placeholder="제목" aria-label="제목" onChange={(e) => setTitle(e.target.value)} />
          <textarea value={body} maxLength={MAX_GUIDE_BODY} rows={16} aria-label="내용"
            placeholder={'공략 내용을 적어 주세요. 링크(https://…)는 눌러서 열 수 있게 보여요.'}
            onChange={(e) => setBody(e.target.value)} />
          <div className="comment-form-foot">
            <span className="muted small">{body.length.toLocaleString('ko-KR')} / {MAX_GUIDE_BODY.toLocaleString('ko-KR')}</span>
            <button type="submit" className="btn primary" disabled={working || !ready}>
              {working ? '저장 중…' : guideId ? '수정하기' : '올리기'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
