const KEY = 'valleylog.guestbookTokens'

/** 이 브라우저에서 쓴 방명록 글의 삭제 토큰, 글 id별. */
export function loadEntryTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export function saveEntryToken(id: string, token: string | null) {
  const tokens = loadEntryTokens()
  if (token) tokens[id] = token
  else delete tokens[id]
  localStorage.setItem(KEY, JSON.stringify(tokens))
}
