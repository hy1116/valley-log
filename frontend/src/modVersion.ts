import { useEffect, useState } from 'react'
import { api, type InstalledMod } from './api'

const MOD_ID = 'ValleyLog.Sync'

/** 점으로 나뉜 버전을 숫자로 비교한다("1.10.0" > "1.9.2"). 숫자가 아닌 부분은 0으로 본다. */
export function isNewer(latest: string, installed: string) {
  const a = latest.split(/[.-]/).map((p) => Number.parseInt(p, 10) || 0)
  const b = installed.split(/[.-]/).map((p) => Number.parseInt(p, 10) || 0)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

/** 호스트가 모드 목록을 공유할 때, 설치된 Valley Log 버전. */
export function installedVersion(mods: InstalledMod[] | null | undefined) {
  return mods?.find((m) => m.id === MOD_ID)?.version || null
}

/** 이 서버가 나눠 주는 모드 버전. 불러오기 전이거나 없으면 null. */
export function useLatestModVersion() {
  const [latest, setLatest] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    api.getLatestModVersion().then((v) => {
      if (active) setLatest(v)
    })
    return () => {
      active = false
    }
  }, [])
  return latest
}
