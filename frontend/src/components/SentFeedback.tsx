import { useEffect, useState } from 'react'
import type { MyFeedback } from '../api'
import { loadMyFeedback, markRepliesSeen } from '../myFeedback'

const date = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { dateStyle: 'medium' })

/** 이 브라우저에서 보낸 피드백과 운영자의 답변. */
export default function SentFeedback() {
  const [feedback, setFeedback] = useState<MyFeedback[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    loadMyFeedback().then((list) => {
      if (!active) return
      setFeedback(list)
      markRepliesSeen(list)
    }).catch(() => active && setFailed(true))
    return () => { active = false }
  }, [])
  if (failed) return <p className="muted small">보낸 피드백을 불러오지 못했어요. 잠시 뒤에 새로고침해 주세요.</p>
  if (feedback.length === 0) return null
  return (
    <section className="stack-sm">
      <h2 className="title-sm">내가 보낸 피드백</h2>
      {feedback.map((f) => (
        <article key={f.id} className="card sent-feedback">
          <span className="muted small">{date(f.createdAt)}</span>
          <p className="comment-body">{f.body}</p>
          {f.reply ? (
            <div className="feedback-reply">
              <span className="small"><strong>운영자 답변</strong> <span className="muted">{date(f.repliedAt!)}</span></span>
              <p className="comment-body">{f.reply}</p>
            </div>
          ) : <span className="muted small">아직 답변이 없어요.</span>}
        </article>
      ))}
    </section>
  )
}
