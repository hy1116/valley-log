import { ArrowLeft, Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import Brand from '../components/Brand'
import ThemeButton from '../components/ThemeButton'
import SentFeedback from '../components/SentFeedback'
import { ApiError, api, type FeedbackCategory } from '../api'
import { rememberFeedback } from '../myFeedback'

const CATEGORIES: [id: FeedbackCategory, label: string][] = [
  ['bug', '버그'],
  ['idea', '제안'],
  ['other', '기타'],
]
const MAX_BODY = 5000
const MAX_LOG_LINK = 200
const LOG_LINK = /^https:\/\/smapi\.io\/log\/[\w-]+\S*$/

function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return '너무 빨리 보내고 있어요. 1분 뒤에 다시 시도해 주세요.'
    if (e.status === 400) return '내용과 이메일 주소를 확인해 주세요.'
  }
  return '보내지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
}

/** 운영자에게 피드백을 보낸다. 이곳으로 오는 링크는 있던 페이지를 {@code state.from}으로 넘기고, SMAPI 로그를 받으려면 {@code state.log}를 넘긴다. */
export default function FeedbackPage() {
  const { from, log: askLog = false } = (useLocation().state as { from?: string; log?: boolean } | null) ?? {}
  const [category, setCategory] = useState<FeedbackCategory>('bug')
  const [body, setBody] = useState('')
  const [contact, setContact] = useState('')
  const [logLink, setLogLink] = useState('')
  const [working, setWorking] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 본문에 함께 보내는 링크가 들어갈 자리를 남긴다.
  const maxBody = askLog ? MAX_BODY - MAX_LOG_LINK - 20 : MAX_BODY

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const link = askLog ? logLink.trim() : ''
    if (!body.trim() && !link) return
    if (link && !LOG_LINK.test(link)) {
      setError('로그 링크를 확인해 주세요. smapi.io/log에 올린 뒤 나오는 https://smapi.io/log/… 주소예요.')
      return
    }
    setWorking(true)
    setError(null)
    try {
      const { id, token } = await api.sendFeedback({ category, body: [link && `SMAPI 로그: ${link}`, body.trim()].filter(Boolean).join('\n\n'), contact: contact.trim() || null, page: from?.slice(0, 200) ?? null })
      rememberFeedback(id, token)
      setBody('')
      setLogLink('')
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
          <ThemeButton />
        </nav>
      </header>
      <main className="guide-page stack">
        <Link to={from ?? '/'} className="back-link muted small"><ArrowLeft size={14} /> {from ? '보던 화면으로' : '홈으로'}</Link>
        <div>
          <h1 className="title-sm">{askLog ? 'SMAPI 로그 보내기' : '피드백 보내기'}</h1>
          <p className="muted small">{askLog ? '모드가 연결되지 않는 원인을 로그에서 찾아볼게요.' : '버그나 바라는 점을 알려 주세요.'} 운영자만 볼 수 있고 공개되지 않아요.</p>
        </div>
        {error && <p className="alert error" role="alert">{error}</p>}
        {sent ? (
          <>
            <p className="alert success" role="status"><Check size={16} /> 잘 받았어요. 고마워요! 답변이 오면 이 브라우저로 사이트에 들어왔을 때 알려 드릴게요.</p>
            <div><button type="button" className="btn" onClick={() => setSent(false)}>하나 더 보내기</button></div>
          </>
        ) : (
          <form className="card guide-form" onSubmit={submit}>
            {askLog && (
              <div className="stack-sm log-help">
                <ol className="steps">
                  <li>SMAPI로 게임을 켜서 문제가 생긴 뒤 게임을 끄세요.</li>
                  <li><a href="https://smapi.io/log" target="_blank" rel="noopener noreferrer">smapi.io/log</a>를 열고, 그 페이지의 안내대로 로그 파일을 찾아 올리세요.</li>
                  <li>올린 뒤 나오는 페이지의 주소를 아래에 붙여 넣으세요.</li>
                </ol>
                <input type="text" inputMode="url" value={logLink} maxLength={MAX_LOG_LINK} autoComplete="off" spellCheck={false}
                  aria-label="SMAPI 로그 링크" placeholder="https://smapi.io/log/…" onChange={(e) => setLogLink(e.target.value)} />
                <p className="muted small">로그에는 설치한 모드 목록과 PC 폴더 경로가 들어 있고, 링크를 아는 사람은 누구나 볼 수 있어요. 올리기 어렵다면 콘솔에 나온 오류를 아래에 적어 주세요.</p>
              </div>
            )}
            {!askLog && (
              <div className="guide-form-row" role="group" aria-label="분류">
                {CATEGORIES.map(([id, label]) => (
                  <button key={id} type="button" className={`chip-toggle${category === id ? ' active' : ''}`}
                    aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>
                ))}
              </div>
            )}
            <textarea value={body} maxLength={maxBody} rows={askLog ? 5 : 10} aria-label="내용"
              placeholder={askLog ? '어디까지 했는지, 어떤 오류가 보였는지 적어 주세요. (로그 링크가 있으면 선택)' : category === 'bug' ? '무엇을 했을 때 어떤 문제가 생겼는지 적어 주세요.' : '내용을 적어 주세요.'}
              onChange={(e) => setBody(e.target.value)} />
            <input type="email" value={contact} maxLength={100} autoComplete="email" aria-label="이메일 (선택)"
              aria-describedby="email-note" placeholder="이메일로도 답장받으려면 적어 주세요 (선택)" onChange={(e) => setContact(e.target.value)} />
            <p id="email-note" className="muted small">
              답변은 이 화면에서 볼 수 있어요. 이메일은 답장할 때만 쓰고 6개월 뒤에 자동으로 지워요. 적지 않아도 보낼 수 있고, 만 14세 미만은 적지 말아 주세요. <Link to="/privacy" target="_blank">개인정보 처리방침</Link>
            </p>
            {from && <p className="muted small">보던 화면의 주소도 함께 보내요: <span className="mono feedback-from">{from}</span></p>}
            <div className="comment-form-foot">
              <span className="muted small">{body.length.toLocaleString('ko-KR')} / {maxBody.toLocaleString('ko-KR')}</span>
              <button type="submit" className="btn primary" disabled={working || (!body.trim() && !(askLog && logLink.trim()))}>{working ? '보내는 중…' : '보내기'}</button>
            </div>
          </form>
        )}
        {/* 보낸 뒤에는 새 피드백까지 다시 불러온다. */}
        <SentFeedback key={String(sent)} />
      </main>
    </div>
  )
}
