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
    id: '2026-12-16-guestbook',
    date: '2026-12-16',
    title: '12월 17일부터 농장에 방명록이 생겨요',
    body: [
      '친구 농장을 구경하고 한마디 남겨 보세요. 로그인 없이 닉네임만 적으면 되고, 글을 쓸 때의 농장 속 날짜가 함께 남아요.',
      '농장 주소를 아는 사람은 누구나 방명록을 읽고 쓸 수 있어요. 농장 주인은 글을 지우거나 방명록을 닫을 수 있어요.',
      '이에 맞춰 개인정보 처리방침이 12월 17일부터 바뀌어요. 방명록의 닉네임과 내용을 지울 때까지 보관하고, 글을 쓰거나 지울 때와 방명록을 열고 닫을 때 다른 글처럼 IP 주소를 30일 동안 기록해요.',
    ],
  },
  {
    id: '2026-12-16-access-log',
    date: '2026-12-16',
    title: '농장 열쇠를 새로 발급할 수 있어요',
    body: [
      '모드 ZIP을 다른 사람에게 보냈거나 열쇠를 바꾸고 싶다면 농장의 모드 탭에서 새로 발급하세요. 대시보드 주소와 기록은 그대로예요.',
      '열쇠는 이 사이트에 농장 데이터를 보낼 때만 쓰여요. 다른 사람이 알게 되더라도 이 사이트에 보이는 농장 데이터가 덮어씌워질 수 있을 뿐, 게임 세이브나 PC에는 영향이 없고 열쇠에 개인정보도 들어 있지 않아요.',
      '농장 데이터와 글을 안전하게 지키기 위해, 바뀌는 일이 있을 때 IP 주소를 기록하고 30일 뒤에 지워요. 보기만 하는 것은 기록하지 않아요. 자세한 내용은 홈 아래의 개인정보 처리방침에 있어요.',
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
