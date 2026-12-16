import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import Brand from '../components/Brand'
import ThemeButton from '../components/ThemeButton'
import { NOTICES } from '../notices'

export default function NoticesPage() {
  const { hash, state } = useLocation()
  const from = (state as { from?: string } | null)?.from

  // 배너가 해당 공지로 연결된다.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: '/notices' }} className="home-nav-link">피드백</Link>
          <ThemeButton />
        </nav>
      </header>
      <main className="guide-page stack">
        <Link to={from ?? '/'} className="back-link muted small"><ArrowLeft size={14} /> {from ? '보던 화면으로' : '홈으로'}</Link>
        <h1 className="title">공지</h1>
        <div className="notice-list">
          {NOTICES.map((notice) => (
            <article key={notice.id} id={notice.id} className="notice">
              <time className="muted small" dateTime={notice.date}>{notice.date.replaceAll('-', '. ')}</time>
              <h2 className="title-sm">{notice.title}</h2>
              {notice.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </article>
          ))}
        </div>
      </main>
    </div>
  )
}
