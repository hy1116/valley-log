import { Sprout } from 'lucide-react'
import { Link } from 'react-router'
import { loadRecentFarms } from '../recentFarms'

/**
 * 로고. 보고 있는 농장이나 이 브라우저에서 마지막으로 연 농장의 개요로 간다.
 * 농장이 없으면 시작 페이지로 간다.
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
