import { Sprout } from 'lucide-react'
import { Link, useParams } from 'react-router'
import GuideBoard from '../components/GuideBoard'

/** The guide board outside any farm, linked from the home page. */
export default function GuidesPage() {
  const { guideId } = useParams()
  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><Sprout size={20} /> Valley Log</Link>
        <Link to="/guides" className="home-nav-link">공략 게시판</Link>
      </header>
      <main className="guide-page"><GuideBoard base="/guides" guideId={guideId} /></main>
    </div>
  )
}
