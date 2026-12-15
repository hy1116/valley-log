import { ArrowLeft, Sprout } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { NOTICES } from '../notices'

export default function NoticesPage() {
  const { hash, state } = useLocation()
  const from = (state as { from?: string } | null)?.from

  // The banner links to its announcement.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><Sprout size={20} /> Valley Log</Link>
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: '/notices' }} className="home-nav-link">피드백</Link>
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
