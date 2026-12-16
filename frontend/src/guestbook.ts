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

/** Delete tokens of guestbook entries written in this browser, by entry id. */
export const loadEntryTokens = () => load(ENTRIES_KEY)
export const saveEntryToken = (id: string, token: string | null) => save(ENTRIES_KEY, id, token)

/** This browser's token to manage the farm's guestbook, if it has shown the farm's key. */
export const ownerToken = (farmId: string): string | null => load(OWNERS_KEY)[farmId] ?? null
export const dropOwnerToken = (farmId: string) => save(OWNERS_KEY, farmId, null)

/** Remembers this browser as the owner's. The key itself is not kept. */
export async function claimGuestbook(farmId: string, key: string): Promise<string> {
  const { ownerToken } = await api.addGuestbookOwner(farmId, key)
  save(OWNERS_KEY, farmId, ownerToken)
  return ownerToken
}
