import { ArrowLeft, Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import Brand from '../components/Brand'
import { ApiError, api, type FeedbackCategory } from '../api'

const CATEGORIES: [id: FeedbackCategory, label: string][] = [
  ['bug', '버그'],
  ['idea', '제안'],
  ['other', '기타'],
]
const MAX_BODY = 5000

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '너무 빨리 보내고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '내용과 이메일 주소를 확인해 주세요.'
  }
  return '보내지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** Sends feedback to the operator. Links here pass the page they are on as {@code state.from}. */
export default function FeedbackPage() {
  const from = (useLocation().state as { from?: string } | null)?.from
  const [category, setCategory] = useState<FeedbackCategory>('bug')
  const [body, setBody] = useState('')
  const [contact, setContact] = useState('')
  const [working, setWorking] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    setWorking(true)
    setError(null)
    try {
      await api.sendFeedback({ category, body: body.trim(), contact: contact.trim() || null, page: from?.slice(0, 200) ?? null })
      setBody('')
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from }} className="home-nav-link">피드백</Link>
        </nav>
      </header>
      <main className="guide-page stack">
        <Link to={from ?? '/'} className="back-link muted small"><ArrowLeft size={14} /> {from ? '보던 화면으로' : '홈으로'}</Link>
        <div>
          <h1 className="title-sm">피드백 보내기</h1>
          <p className="muted small">버그나 바라는 점을 알려 주세요. 운영자만 볼 수 있고 공개되지 않아요.</p>
        </div>
        {error && <p className="alert error" role="alert">{error}</p>}
        {sent ? (
          <>
            <p className="alert success" role="status"><Check size={16} /> 잘 받았어요. 고마워요!</p>
            <div><button type="button" className="btn" onClick={() => setSent(false)}>하나 더 보내기</button></div>
          </>
        ) : (
          <form className="card guide-form" onSubmit={submit}>
            <div className="guide-form-row" role="group" aria-label="분류">
              {CATEGORIES.map(([id, label]) => (
                <button key={id} type="button" className={`chip-toggle${category === id ? ' active' : ''}`}
                  aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>
              ))}
            </div>
            <textarea value={body} maxLength={MAX_BODY} rows={10} aria-label="내용"
              placeholder={category === 'bug' ? '무엇을 했을 때 어떤 문제가 생겼는지 적어 주세요.' : '내용을 적어 주세요.'}
              onChange={(e) => setBody(e.target.value)} />
            <input type="email" value={contact} maxLength={100} autoComplete="email" aria-label="이메일 (선택)"
              aria-describedby="email-note" placeholder="답장받을 이메일 (선택)" onChange={(e) => setContact(e.target.value)} />
            <p id="email-note" className="muted small">
              이메일은 답장할 때만 쓰고 6개월 뒤에 자동으로 지워요. 적지 않아도 보낼 수 있고, 만 14세 미만은 적지 말아 주세요. <Link to="/privacy" target="_blank">개인정보 처리방침</Link>
            </p>
            {from && <p className="muted small">보던 화면의 주소도 함께 보내요: <span className="mono feedback-from">{from}</span></p>}
            <div className="comment-form-foot">
              <span className="muted small">{body.length.toLocaleString('ko-KR')} / {MAX_BODY.toLocaleString('ko-KR')}</span>
              <button type="submit" className="btn primary" disabled={working || !body.trim()}>{working ? '보내는 중…' : '보내기'}</button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}
