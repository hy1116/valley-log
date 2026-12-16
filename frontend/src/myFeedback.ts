import { api, type MyFeedback } from './api'

/** 이 브라우저에서 보낸 피드백. 비밀값이 있어야 답변을 읽을 수 있다. */
interface Sent {
  id: string
  token: string
  /** 이미 본 답변의 시각. 답변을 고치면 시각이 바뀌어서 다시 알려 준다. */
  seen?: string
}

const KEY = 'valleylog.feedback'
/** 서버가 한 번에 받는 수. */
const MAX = 50

function load(): Sent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Sent[]
  } catch {
    return []
  }
}

const save = (sent: Sent[]) => localStorage.setItem(KEY, JSON.stringify(sent.slice(0, MAX)))

export const rememberFeedback = (id: string, token: string) => save([{ id, token }, ...load()])

/** 이 브라우저에서 보낸 피드백과 답변, 최신순. 보낸 적이 없으면 서버에 묻지 않는다. */
export async function loadMyFeedback(): Promise<MyFeedback[]> {
  const sent = load()
  return sent.length === 0 ? [] : api.getMyFeedback(sent.map((s) => s.token))
}

export function hasUnseenReply(feedback: MyFeedback[]) {
  const seen = new Map(load().map((s) => [s.id, s.seen]))
  return feedback.some((f) => f.repliedAt && seen.get(f.id) !== f.repliedAt)
}

export function markRepliesSeen(feedback: MyFeedback[]) {
  const replied = new Map(feedback.map((f) => [f.id, f.repliedAt ?? undefined]))
  save(load().map((s) => ({ ...s, seen: replied.get(s.id) ?? s.seen })))
}
