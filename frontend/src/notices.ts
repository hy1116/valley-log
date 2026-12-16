// Announcements, newest first. To post one, add it at the top and push to main: the site updates itself in a few minutes.
export interface Notice {
  /** Never reuse or change it: browsers remember which banners were closed by it. */
  id: string
  /** Day it was posted, e.g. '2026-12-15'. */
  date: string
  title: string
  /** One entry per paragraph. */
  body: string[]
  /** Also show the title in a banner on every page, through this day (Korean time). Leave it out for ordinary news. */
  bannerUntil?: string
}

export const NOTICES: Notice[] = [
  {
    id: '2026-12-16-access-log',
    date: '2026-12-16',
    title: '열쇠 새로 발급과 IP 기록 안내',
    body: [
      '농장 열쇠가 다른 사람에게 넘어갔다면 농장의 모드 탭에서 새로 발급할 수 있어요.',
      '악용과 열쇠 유출을 찾기 위해 농장 데이터나 글이 바뀔 때 IP 주소를 기록하고 30일 뒤에 지워요. 보기만 하는 것은 기록하지 않아요. 자세한 내용은 홈 아래의 개인정보 안내에 있어요.',
    ],
  },
  {
    id: '2026-12-15-notices',
    date: '2026-12-15',
    title: '공지 페이지를 열었어요',
    body: [
      '새 기능과 점검 소식을 이곳에 올릴게요.',
      '바라는 점이나 버그는 피드백으로 보내 주세요.',
    ],
  },
]

const KEY = 'valleylog.closedNotices'

function closedNotices(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** The newest announcement to show in the banner: not over, and not closed in this browser. */
export function currentBanner(now = new Date()): Notice | null {
  const closed = closedNotices()
  return NOTICES.find((n) => n.bannerUntil && now < new Date(`${n.bannerUntil}T24:00:00+09:00`) && !closed.includes(n.id)) ?? null
}

export function closeBanner(id: string) {
  // Only ids still listed are kept, so this does not grow forever.
  const closed = closedNotices().filter((c) => NOTICES.some((n) => n.id === c))
  localStorage.setItem(KEY, JSON.stringify([...closed, id]))
}
