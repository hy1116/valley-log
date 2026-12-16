import { Sprout } from 'lucide-react'
import { Link } from 'react-router'
import { loadRecentFarms } from '../recentFarms'

/**
 * The logo. Leads to the overview of the farm being viewed, or else the one last opened in this browser;
 * without any farm, to the start page.
 */
export default function Brand({ farmId, onClick }: { farmId?: string; onClick?: () => void }) {
  const target = farmId ?? loadRecentFarms()[0]?.id
  return (
    <Link to={target ? `/farms/${target}` : '/'} className="brand" onClick={onClick}
      aria-label={target ? 'Valley Log 농장 개요' : 'Valley Log 홈'}>
      <Sprout size={20} /><span className="brand-text">Valley Log</span>
    </Link>
  )
}
