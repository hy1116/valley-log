import { Sprout } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import GuideBoard from '../components/GuideBoard'

/** The guide board outside any farm, linked from the home page. */
export default function GuidesPage() {
  const { guideId } = useParams()
  const { pathname } = useLocation()
  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><Sprout size={20} /> Valley Log</Link>
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: pathname }} className="home-nav-link">피드백</Link>
        </nav>
      </header>
      <main className="guide-page"><GuideBoard base="/guides" guideId={guideId} /></main>
    </div>
  )
}
