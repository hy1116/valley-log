import { Link, useLocation, useParams } from 'react-router'
import Brand from '../components/Brand'
import ThemeButton from '../components/ThemeButton'
import GuideBoard from '../components/GuideBoard'

/** 농장 밖에서 보는 공략 게시판. 홈에서 연결된다. */
export default function GuidesPage() {
  const { guideId } = useParams()
  const { pathname } = useLocation()
  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: pathname }} className="home-nav-link">피드백</Link>
          <ThemeButton />
        </nav>
      </header>
      <main className="guide-page"><GuideBoard base="/guides" guideId={guideId} /></main>
    </div>
  )
}
