import { useSyncExternalStore } from 'react'
import { api } from './api'

// 농장 열쇠를 확인한 브라우저가 가진 주인 토큰, 농장 id별. 방명록과 목표만 관리할 수 있다. 열쇠 자체는 저장하지 않는다.
const KEY = 'valleylog.farmOwners'
const listeners = new Set<() => void>()

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function save(farmId: string, token: string | null) {
  const tokens = load()
  if (token) tokens[farmId] = token
  else delete tokens[farmId]
  localStorage.setItem(KEY, JSON.stringify(tokens))
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // 다른 탭에서 확인했을 때도 알아챈다.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** 이 브라우저가 농장 주인의 것이면 그 토큰, 아니면 null. */
export const useOwnerToken = (farmId: string) => useSyncExternalStore(subscribe, () => load()[farmId] ?? null)

/** 이 브라우저를 주인의 것으로 기억한다. */
export async function claimFarm(farmId: string, key: string) {
  save(farmId, (await api.addOwner(farmId, key)).ownerToken)
}

/** 열쇠가 바뀌어 서버가 토큰을 더는 받지 않을 때. */
export const dropOwnerToken = (farmId: string) => save(farmId, null)
