import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import NoticeBanner from './components/NoticeBanner'
import FarmPage from './pages/FarmPage'
import FeedbackPage from './pages/FeedbackPage'
import GuidesPage from './pages/GuidesPage'
import HomePage from './pages/HomePage'
import InstallPage from './pages/InstallPage'
import NoticesPage from './pages/NoticesPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <NoticeBanner />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:guideId" element={<GuidesPage />} />
        <Route path="/install" element={<InstallPage />} />
        <Route path="/notices" element={<NoticesPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/farms/:farmId" element={<FarmPage />} />
        <Route path="/farms/:farmId/:section" element={<FarmPage />} />
        <Route path="/farms/:farmId/:section/:itemId" element={<FarmPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
