import { useLocation } from 'react-router'
import NoticeBanner from './NoticeBanner'
import ReplyBanner from './ReplyBanner'

/** 페이지 맨 위의 알림 줄들. 농장 페이지는 사이드바와 겹치지 않게 본문 위에 직접 놓는다. */
export default function TopBanners() {
  return (
    <div className="top-banners">
      <NoticeBanner />
      <ReplyBanner />
    </div>
  )
}

/** 농장 페이지가 아닌 곳에서 맨 위에 알림 줄을 보여 준다. */
export function GlobalBanners() {
  const { pathname } = useLocation()
  return pathname.startsWith('/farms/') ? null : <TopBanners />
}
