import { Link } from 'react-router'

/**
 * 받은 모드를 설치하는 방법. 설치 ID는 아무것도 보내기 전, 게임을 켜자마자 콘솔에 나온다.
 * 농장이 연결됐는지는 세이브를 연 뒤에 뜨는 게임 속 알림으로 알 수 있다.
 */
export default function InstallSteps() {
  return (
    <div className="stack-sm">
      <ol className="steps">
        <li>받은 <strong>ValleyLog.zip</strong>을 게임의 <strong>Mods</strong> 폴더에 압축 해제</li>
        <li>SMAPI로 게임을 켜고 <strong>세이브 열기</strong></li>
        <li>게임에 <strong>“Valley Log 연결됨”</strong> 알림이 뜨면 완료</li>
        <li>그다음부터는 게임에서 <strong>F8</strong>만 누르면 이 대시보드가 열려요</li>
      </ol>
      <p className="muted small">받은 지 30일 안에 연결해 주세요. 그때까지 연결하지 않은 농장은 자동으로 지워져요.</p>
      <Link to="/install" className="small install-link">설치 가이드 자세히 보기</Link>
    </div>
  )
}
