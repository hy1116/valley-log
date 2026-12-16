import { api } from './api'

const ENTRIES_KEY = 'valleylog.guestbookTokens'
const OWNERS_KEY = 'valleylog.guestbookOwners'

function load(key: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function save(key: string, id: string, token: string | null) {
  const tokens = load(key)
  if (token) tokens[id] = token
  else delete tokens[id]
  localStorage.setItem(key, JSON.stringify(tokens))
}

/** 이 브라우저에서 쓴 방명록 글의 삭제 토큰, 글 id별. */
export const loadEntryTokens = () => load(ENTRIES_KEY)
export const saveEntryToken = (id: string, token: string | null) => save(ENTRIES_KEY, id, token)

/** 농장 열쇠를 확인한 적이 있으면, 이 브라우저가 가진 방명록 관리 토큰. */
export const ownerToken = (farmId: string): string | null => load(OWNERS_KEY)[farmId] ?? null
export const dropOwnerToken = (farmId: string) => save(OWNERS_KEY, farmId, null)

/** 이 브라우저를 주인의 것으로 기억한다. 열쇠 자체는 저장하지 않는다. */
export async function claimGuestbook(farmId: string, key: string): Promise<string> {
  const { ownerToken } = await api.addGuestbookOwner(farmId, key)
  save(OWNERS_KEY, farmId, ownerToken)
  return ownerToken
}
