import type { LiveStatus } from '../useLiveFarm'

const LABELS: Record<LiveStatus, string> = {
  connecting: '연결 중',
  live: '실시간',
  reconnecting: '재연결 중',
}

export default function LiveBadge({ status }: { status: LiveStatus }) {
  return (
    <span className={`live-badge ${status}`} title="게임과의 실시간 연결 상태">
      <span className="dot" aria-hidden />
      {LABELS[status]}
    </span>
  )
}
