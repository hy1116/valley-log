import { ArrowLeft, Check, Download } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { isInstalledApp, useInstallPrompt } from '../appInstall'
import Brand from '../components/Brand'
import ThemeButton from '../components/ThemeButton'

/** 사이트를 앱으로 설치하는 방법. 브라우저가 지원하면 버튼도 보여 준다. */
export default function AppPage() {
  const from = (useLocation().state as { from?: string } | null)?.from
  const install = useInstallPrompt()
  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/install" className="home-nav-link">모드 설치 가이드</Link>
          <Link to="/feedback" state={{ from: '/app' }} className="home-nav-link">피드백</Link>
          <ThemeButton />
        </nav>
      </header>
      <main className="guide-page stack-lg install">
        <Link to={from ?? '/'} className="back-link muted small"><ArrowLeft size={14} /> {from ? '보던 화면으로' : '홈으로'}</Link>
        <div>
          <h1 className="title">앱으로 설치</h1>
          <p className="muted">휴대폰이나 PC에 설치하면 주소를 입력하지 않고 아이콘을 눌러 바로 열 수 있어요. 앱도 인터넷에 연결돼 있어야 해요.</p>
        </div>
        {isInstalledApp() ? (
          <p className="alert success"><Check size={16} /> 지금 앱으로 보고 있어요.</p>
        ) : install && (
          <div><button type="button" className="btn primary" onClick={install}><Download size={16} /> 앱 설치</button></div>
        )}
        <section className="stack-sm">
          <h2 className="title-sm">아이폰·아이패드 (Safari)</h2>
          <ul>
            <li>먼저 <strong>내 농장 화면</strong>을 여세요. 앱을 켜면 그 화면부터 나와요.</li>
            <li>공유 버튼을 누르고 <strong>홈 화면에 추가</strong>를 고르세요.</li>
          </ul>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">안드로이드 (Chrome·삼성 인터넷)</h2>
          <ul>
            <li>위에 <strong>앱 설치</strong> 버튼이 보이면 누르세요.</li>
            <li>안 보이면 브라우저 메뉴에서 <strong>홈 화면에 추가</strong>나 <strong>앱 설치</strong>를 고르세요.</li>
          </ul>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">PC (Chrome·Edge)</h2>
          <ul>
            <li>위의 <strong>앱 설치</strong> 버튼이나 주소창 오른쪽의 설치 아이콘을 누르세요.</li>
          </ul>
        </section>
        <p className="muted small">
          카페나 메신저 앱 안에서 열었다면 설치가 안 될 수 있어요. Safari나 Chrome에서 다시 열어 주세요. 게임 데이터를 보내려면 PC에 <Link to="/install">모드</Link>도 설치해야 해요.
        </p>
      </main>
    </div>
  )
}
