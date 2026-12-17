import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import './appInstall'
import NoticeBanner from './components/NoticeBanner'
import ReplyBanner from './components/ReplyBanner'
import ThemeButton from './components/ThemeButton'
import { claimFromAddress } from './owners'
import AppPage from './pages/AppPage'
import FarmPage from './pages/FarmPage'
import FeedbackPage from './pages/FeedbackPage'
import GuidesPage from './pages/GuidesPage'
import HomePage from './pages/HomePage'
import InstallPage from './pages/InstallPage'
import NoticesPage from './pages/NoticesPage'
import PrivacyPage from './pages/PrivacyPage'

// 라우터가 주소를 읽기 전에 코드를 지운다.
claimFromAddress()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <NoticeBanner />
      <ReplyBanner />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:guideId" element={<GuidesPage />} />
        <Route path="/app" element={<AppPage />} />
        <Route path="/install" element={<InstallPage />} />
        <Route path="/notices" element={<NoticesPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/farms/:farmId" element={<FarmPage />} />
        <Route path="/farms/:farmId/:section" element={<FarmPage />} />
        <Route path="/farms/:farmId/:section/:itemId" element={<FarmPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <ThemeButton floating />
    </BrowserRouter>
  </StrictMode>,
)
