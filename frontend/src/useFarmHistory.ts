import { useEffect, useState } from 'react'
import { api, type FarmHistory } from './api'

/** 날짜별 농장 성장 기록. `version`이 바뀌면 다시 불러오고, 그때까지는 이전 것을 쓴다. */
export function useFarmHistory(farmId: string, version: string | null | undefined) {
  const [history, setHistory] = useState<FarmHistory | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    api.getHistory(farmId).then(
      (loaded) => {
        if (!active) return
        setHistory(loaded)
        setFailed(false)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [farmId, version])
  return { history, failed }
}
