import { percent } from '../format'

export default function ProgressBar({ done, total }: { done: number; total: number }) {
  const value = percent(done, total)
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-fill${value === 100 ? ' complete' : ''}`} style={{ width: `${value}%` }} />
    </div>
  )
}
