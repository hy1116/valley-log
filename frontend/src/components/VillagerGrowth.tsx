import type { FarmerProgress, SaveProgress } from '../api'
import { dayIndex, growthDays, heartSeries } from '../growth'
import { useFarmHistory } from '../useFarmHistory'
import TimeChart from './TimeChart'

interface Props {
  farmId: string
  villagerId: string
  progress: SaveProgress
  farmer: FarmerProgress
}

/** How one villager's hearts grew. Nothing until there are two days to compare. */
export default function VillagerGrowth({ farmId, villagerId, progress, farmer }: Props) {
  const today = dayIndex(progress.date)
  const { history } = useFarmHistory(farmId, String(today))
  const maxHearts = farmer.friendships.find((f) => f.villagerId === villagerId)?.maxHearts
  const days = history ? growthDays(history, farmer.uniqueId) : []
  if (days.length < 2 || !maxHearts) return null
  return (
    <div className="stack-sm">
      <h3 className="group-title">하트 변화</h3>
      <TimeChart kind="line" from={days[0].day} to={Math.max(today, days[0].day + 6)} max={maxHearts} height={140}
        label="하트 변화" points={heartSeries(days, villagerId)} format={(p) => `${p.y} 하트`} />
    </div>
  )
}
