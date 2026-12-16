import { FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

function Problem({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="install-problem">
      <summary>{question}</summary>
      <div className="stack-sm">{children}</div>
    </details>
  )
}

/** What usually keeps the game from connecting, and what to do about it. */
export default function InstallProblems() {
  return (
      <div className="install-problems">
        <Problem question="콘솔에 Valley Log가 안 보여요">
          <p>Mods 폴더 위치와 위의 폴더 모양을 확인해 주세요. Steam에서 게임을 바로 켜면 SMAPI 없이 실행될 수 있어요. 검은 콘솔 창이 함께 떠야 해요.</p>
        </Problem>
        <Problem question="콘솔에 Valley Log가 빨간 글씨로 나오거나 건너뛰었다(skipped)고 떠요">
          <p>스타듀밸리 1.6과 SMAPI 4 이상인지 확인해 주세요. <a href="https://smapi.io" target="_blank" rel="noopener noreferrer">smapi.io</a>에서 최신 SMAPI를 받아 다시 설치하면 풀리는 경우가 많아요.</p>
          <p>그래도 같다면 ValleyLog 폴더를 지우고 받은 ZIP을 다시 압축 해제해 보세요. 아래에서 로그를 보내 주시면 원인을 찾아볼게요.</p>
        </Problem>
        <Problem question="콘솔에는 보이는데 “연결됨” 알림이 안 떠요">
          <p>세이브를 열었는지, 인터넷에 연결돼 있는지 확인해 주세요. 콘솔에 <code>valleylog_status</code>를 입력하면 연결 상태가 나오고, <code>valleylog_sync</code>를 입력하면 바로 다시 보내요.</p>
        </Problem>
        <Problem question="“연결된 세이브가 아니라서 동기화하지 않아요”라고 떠요">
          <p>농장 하나에는 세이브 하나만 연결돼요. 지금 연 세이브로 바꾸려면 콘솔에 <code>valleylog_bind</code>를 입력하세요. 이 농장의 기존 진행도는 새 세이브의 것으로 바뀌어요.</p>
        </Problem>
        <Problem question="“토큰이 거부됐어요”라고 떠요">
          <p>농장 열쇠를 새로 발급했다면 <code>config.json</code>의 IngestToken을 새 열쇠로 바꿔 주세요.</p>
          <p>그런 적이 없다면 모드를 받고 30일 넘게 연결하지 않아 농장이 지워졌거나, 모드의 설정이 맞지 않는 거예요. 홈에서 모드를 새로 받아 ValleyLog 폴더를 통째로 바꿔 주세요. 새 농장으로 시작하니 대시보드 주소도 바뀌어요.</p>
        </Problem>
        <Problem question="멀티플레이에서는 누가 설치하나요?">
          <p>농장 주인(호스트)만 설치하면 모든 농부의 진행도가 함께 나와요. 손님으로 참여한 쪽에서는 보내지 않아요.</p>
        </Problem>
      </div>
  )
}

/** Leads to the feedback form, which then asks for the SMAPI log: the server never hears of a mod that did not start. */
export function SendLog({ from }: { from: string }) {
  return (
    <div className="send-log">
      <span className="muted small">그래도 안 되면 SMAPI 로그를 보내 주세요. 원인을 찾아볼게요.</span>
      <Link to="/feedback" state={{ from, log: true }} className="btn"><FileText size={16} /> 로그 보내기</Link>
    </div>
  )
}
