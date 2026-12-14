import { percent } from '../format'
import ProgressBar from './ProgressBar'

interface Props {
  label: string
  done: number
  total: number
  onClick?: () => void
  active?: boolean
}

export default function SummaryCard({ label, done, total, onClick, active }: Props) {
  return (
    <button type="button" className={`summary-card${active ? ' active' : ''}`} onClick={onClick}>
      <span className="summary-label">{label}</span>
      <span className="summary-value">
        {done}
        <span className="summary-total"> / {total}</span>
      </span>
      <ProgressBar done={done} total={total} />
      <span className="summary-percent">{percent(done, total)}%</span>
    </button>
  )
}
