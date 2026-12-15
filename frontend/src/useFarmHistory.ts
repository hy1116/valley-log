import { useEffect, useState } from 'react'
import { api, type FarmHistory } from './api'

/** The farm's growth by day, loaded again when `version` changes. The old one stays until then. */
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
