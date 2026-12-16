import { MessageSquare } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { MyFeedback } from '../api'
import { hasUnseenReply, loadMyFeedback } from '../myFeedback'

/** 보낸 피드백에 아직 보지 않은 답변이 있으면 모든 페이지 위에 알려 준다. 피드백 화면을 열면 사라진다. */
export default function ReplyBanner() {
  const { pathname } = useLocation()
  const [feedback, setFeedback] = useState<MyFeedback[]>([])
  useEffect(() => {
    let active = true
    loadMyFeedback().then((list) => active && setFeedback(list)).catch(() => {})
    return () => { active = false }
  }, [])
  if (pathname === '/feedback' || !hasUnseenReply(feedback)) return null
  return (
    <div className="notice-banner reply-banner" role="status">
      <Link to="/feedback" state={{ from: pathname }}><MessageSquare size={16} /> <span>보내 주신 피드백에 답변이 왔어요</span></Link>
    </div>
  )
}
