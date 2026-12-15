/** The nickname last used for a comment or a guide, so the forms start with it. */
export const AUTHOR_KEY = 'valleylog.commentAuthor'

const TOKENS_KEY = 'valleylog.guideTokens'

export const GUIDE_CATEGORIES: [id: string, label: string][] = [
  ['general', '일반'],
  ['farming', '농사'],
  ['fishing', '낚시'],
  ['mining', '광산·전투'],
  ['bundles', '마을회관'],
  ['island', '진저섬'],
  ['perfection', '완벽 달성'],
  ['mods', '모드'],
]

export function categoryLabel(id: string) {
  return GUIDE_CATEGORIES.find(([c]) => c === id)?.[1] ?? id
}

export const MAX_TITLE = 100
export const MAX_GUIDE_BODY = 20000

/** Edit tokens of guides written in this browser, by guide id. */
export function loadGuideTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export function saveGuideToken(id: string, token: string | null) {
  const tokens = loadGuideTokens()
  if (token) tokens[id] = token
  else delete tokens[id]
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
}
