import { useMemo, useSyncExternalStore } from 'react'
import { api } from './api'

// 농장 열쇠를 확인한 브라우저가 가진 주인 토큰, 농장 id별. 방명록과 목표를 관리하고 글을 쓸 때만 쓴다. 열쇠 자체는 저장하지 않는다.
const KEY = 'valleylog.farmOwners'
const listeners = new Set<() => void>()

const stored = () => localStorage.getItem(KEY)

function load(json = stored()): Record<string, string> {
  try {
    return JSON.parse(json ?? '{}') as Record<string, string>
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

/** 이 브라우저가 주인인 모든 농장의 토큰, 농장 id별. */
export function useOwnerTokens(): Record<string, string> {
  // 바뀌지 않았으면 같은 값이어야 하므로 객체가 아니라 문자열을 구독한다.
  const json = useSyncExternalStore(subscribe, stored)
  return useMemo(() => load(json), [json])
}

/** 이 브라우저를 주인의 것으로 기억한다. */
export async function claimFarm(farmId: string, key: string) {
  save(farmId, (await api.addOwner(farmId, key)).ownerToken)
}

/**
 * 게임에서 F8로 연 주소(`/farms/{id}#owner={코드}`)면 이 브라우저를 주인의 것으로 기억한다. 코드는 주소를 복사해
 * 공유할 때 따라가지 않도록 바로 지운다. 실패해도 대시보드는 그대로 볼 수 있으니 알리지 않는다.
 */
export function claimFromAddress() {
  const farmId = /^\/farms\/([^/]+)/.exec(location.pathname)?.[1]
  const code = /^#owner=([\w-]+)$/.exec(location.hash)?.[1]
  if (!farmId || !code) return
  history.replaceState(history.state, '', location.pathname + location.search)
  // 이미 주인이면 새로 받지 않는다. 주인 수에 한도가 있어서, 열 때마다 받으면 다른 기기가 권한을 잃는다.
  if (load()[farmId]) return
  api.redeemOwnerCode(farmId, code).then(({ ownerToken }) => save(farmId, ownerToken)).catch(() => {})
}

/** 열쇠가 바뀌어 서버가 토큰을 더는 받지 않을 때. */
export const dropOwnerToken = (farmId: string) => save(farmId, null)
