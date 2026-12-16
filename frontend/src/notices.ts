// 공지, 최신순. 올리려면 맨 위에 추가하고 main에 push한다. 몇 분 안에 사이트가 스스로 갱신된다.
export interface Notice {
  /** 다시 쓰거나 바꾸지 않는다. 브라우저가 이 값으로 닫은 배너를 기억한다. */
  id: string
  /** 올린 날. 예: '2026-12-15'. */
  date: string
  title: string
  /** 항목 하나가 문단 하나다. */
  body: string[]
  /** 이날까지(한국 시각) 모든 페이지의 배너에도 제목을 보여 준다. 평범한 소식이면 뺀다. */
  bannerUntil?: string
}

export const NOTICES: Notice[] = [
  {
    id: '2026-12-16-farm-comments',
    date: '2026-12-16',
    title: '이제 글을 농장 이름으로 쓰고, 댓글에 답글을 달 수 있어요',
    body: [
      '댓글, 공략, 방명록에 닉네임 대신 내 농장 이름이 보여요. 따로 입력할 것 없이 내 농장의 모드를 받은 브라우저에서 바로 쓸 수 있고, 읽는 것은 지금처럼 누구나 할 수 있어요.',
      '12월 16일 전에 모드를 받았거나 다른 기기에서 쓰고 싶다면, 그 브라우저에서 농장의 모드 탭을 열고 열쇠를 새로 발급해 주세요. 게임의 모드에도 새 열쇠를 넣어야 해요.',
      '글에 농장 주소는 보이지 않아요. 전에 쓴 글은 닉네임 그대로 남아요.',
      '이에 맞춰 개인정보 처리방침이 12월 16일부터 바뀌어요. 새 글에는 닉네임 대신 쓸 때의 농장 이름을 지울 때까지 보관해요.',
    ],
  },
  {
    id: '2026-12-16-guestbook',
    date: '2026-12-16',
    title: '12월 16일부터 농장에 방명록과 목표가 생겨요',
    body: [
      '친구 농장을 구경하고 한마디 남겨 보세요. 글을 쓸 때의 농장 속 날짜가 함께 남아요.',
      '농장 주소를 아는 사람은 누구나 방명록을 읽을 수 있어요. 농장 주인은 글을 지우거나 방명록을 닫을 수 있어요.',
      '물고기나 요리 같은 항목의 상세 페이지에서 목표를 정할 수 있어요. 게임에서 달성하면 자동으로 체크되고 달성한 날짜가 남아요. 목표도 농장 주소를 아는 사람은 누구나 볼 수 있고, 농장 주인만 바꿀 수 있어요.',
      '이에 맞춰 개인정보 처리방침이 12월 16일부터 바뀌어요. 목표와 달성한 날짜는 다른 농장 정보와 함께, 방명록의 글쓴이 이름과 내용은 지울 때까지 보관해요. 방명록에 글을 쓰거나 지울 때와 방명록을 열고 닫을 때 다른 글처럼 IP 주소를 30일 동안 기록해요.',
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

/** 배너에 보여 줄 가장 새로운 공지: 기간이 남았고 이 브라우저에서 닫지 않은 것. */
export function currentBanner(now = new Date()): Notice | null {
  const closed = closedNotices()
  return NOTICES.find((n) => n.bannerUntil && now < new Date(`${n.bannerUntil}T24:00:00+09:00`) && !closed.includes(n.id)) ?? null
}

export function closeBanner(id: string) {
  // 목록에 남은 id만 보관해서 끝없이 늘어나지 않게 한다.
  const closed = closedNotices().filter((c) => NOTICES.some((n) => n.id === c))
  localStorage.setItem(KEY, JSON.stringify([...closed, id]))
}
