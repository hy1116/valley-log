import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import Brand from '../components/Brand'
import ThemeButton from '../components/ThemeButton'
import InstallProblems, { SendLog } from '../components/InstallProblems'
import SmapiConsole from '../components/SmapiConsole'

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="install-step">
      <span className="install-number" aria-hidden>{number}</span>
      <div className="stack-sm">
        <h2 className="title-sm">{title}</h2>
        {children}
      </div>
    </section>
  )
}

/** 자세한 설치 가이드. 간단한 설치 단계를 보여 주는 모든 곳에서 연결된다. */
export default function InstallPage() {
  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: '/install' }} className="home-nav-link">피드백</Link>
          <ThemeButton />
        </nav>
      </header>
      <main className="guide-page stack-lg install">
        <Link to="/" className="back-link muted small"><ArrowLeft size={14} /> 홈으로</Link>
        <div>
          <h1 className="title">설치 가이드</h1>
          <p className="muted">PC(Windows·macOS·Linux)의 스타듀밸리 1.6과 SMAPI 4가 필요해요.</p>
        </div>

        <Step number={1} title="SMAPI 설치">
          <p>모드를 쓰게 해 주는 프로그램이에요. 이미 다른 모드를 쓰고 있다면 건너뛰세요.</p>
          <p>
            <a href="https://smapi.io" target="_blank" rel="noopener noreferrer">smapi.io</a>에서 받아 압축을 풀고,
            운영체제에 맞는 <strong>install on …</strong> 파일을 실행해 안내를 따라 주세요.
          </p>
        </Step>

        <Step number={2} title="Valley Log 모드 받기">
          <p>게임이 있는 PC에서 <Link to="/">홈</Link>을 열고 <strong>모드 다운로드</strong>를 누르세요. 내 농장 전용 설정이 들어 있어서 따로 입력할 것이 없어요.</p>
          <p className="muted small">ZIP에는 내 농장 열쇠가 들어 있으니 다른 사람과 공유하지 마세요. 이미 보냈다면 농장의 모드 탭에서 열쇠를 새로 발급할 수 있어요.</p>
          <p className="muted small">받은 지 30일 안에 게임과 연결해 주세요. 그때까지 연결하지 않은 농장은 자동으로 지워져서 모드를 다시 받아야 해요.</p>
        </Step>

        <Step number={3} title="Mods 폴더에 넣기">
          <p>게임 폴더 안의 <strong>Mods</strong> 폴더에 ZIP을 압축 해제하세요.</p>
          <ul>
            <li><strong>Steam:</strong> 라이브러리에서 스타듀밸리 우클릭 → 관리 → 로컬 파일 보기</li>
            <li><strong>macOS:</strong> 열린 폴더에서 <code>Contents/MacOS</code> 안에 Mods 폴더가 있어요</li>
          </ul>
          <p>이렇게 들어 있으면 맞아요.</p>
          <pre className="code-block">{'Mods\n└─ ValleyLog\n   ├─ manifest.json\n   ├─ config.json\n   └─ ValleyLog.dll'}</pre>
        </Step>

        <Step number={4} title="SMAPI로 게임을 켜고 세이브 열기">
          <p>세이브를 열고 잠시 기다리면 게임에 <strong>“Valley Log 연결됨”</strong> 알림이 떠요. 이 알림이 보이면 연동이 끝난 거예요.</p>
          <p className="muted small">처음 연 세이브가 내 농장에 연결돼요. 추적하고 싶은 세이브를 먼저 여세요.</p>
        </Step>

        <Step number={5} title="대시보드 열기">
          <p>모드를 받으면 내 농장 대시보드가 바로 열려요. 그대로 두면 게임이 연결될 때 진행도가 나와요.</p>
          <p>게임에서 <strong>F8</strong> 키를 눌러도 열려요. 이렇게 연 브라우저에서는 바로 내 농장 이름으로 글을 쓰고 목표를 정할 수 있어요.</p>
          <p>창을 닫았다면 모드를 받은 브라우저로 <Link to="/">홈</Link>에 들어와 <strong>농장 이어보기</strong>에서 여세요. 다른 기기에서는 게임과 함께 뜨는 검은 창(SMAPI 콘솔)에서 주소를 복사해 브라우저에 붙여 넣으세요.</p>
          <SmapiConsole />
          <p className="muted small">주소는 연결되기 전에도 나와요.</p>
        </Step>

        <section className="stack-sm">
          <h2 className="title-sm">잘 안 될 때</h2>
          <InstallProblems />
          <SendLog from="/install" />
        </section>
      </main>
    </div>
  )
}
