import { useEffect, useState } from 'react'
import { api, type InstalledMod } from './api'

const MOD_ID = 'ValleyLog.Sync'

/** Compares dotted versions numerically ("1.10.0" > "1.9.2"); non-numeric parts count as 0. */
export function isNewer(latest: string, installed: string) {
  const a = latest.split(/[.-]/).map((p) => Number.parseInt(p, 10) || 0)
  const b = installed.split(/[.-]/).map((p) => Number.parseInt(p, 10) || 0)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

/** The installed Valley Log version, when the host shares their mod list. */
export function installedVersion(mods: InstalledMod[] | null | undefined) {
  return mods?.find((m) => m.id === MOD_ID)?.version || null
}

/** Version of the mod this server hands out; null until loaded or if there is none. */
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
