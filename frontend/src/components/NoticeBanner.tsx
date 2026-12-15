import { Megaphone, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { closeBanner, currentBanner } from '../notices'

/** One line above every page for an important announcement, until it is over or closed. */
export default function NoticeBanner() {
  const [notice, setNotice] = useState(() => currentBanner())
  if (!notice) return null

  function close(id: string) {
    closeBanner(id)
    setNotice(currentBanner())
  }

  return (
    <div className="notice-banner" role="region" aria-label="공지">
      <Link to={`/notices#${notice.id}`}><Megaphone size={16} /> <span>{notice.title}</span></Link>
      <button type="button" onClick={() => close(notice.id)} aria-label="공지 닫기" title="닫기"><X size={16} /></button>
    </div>
  )
}
