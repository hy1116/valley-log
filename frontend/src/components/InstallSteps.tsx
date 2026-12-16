import { Link } from 'react-router'

/**
 * How to install the downloaded mod. The console shows the install id as soon as the game starts, before anything is
 * sent; the in-game message after loading a save is what tells that the farm is connected.
 */
export default function InstallSteps() {
  return (
    <div className="stack-sm">
      <ol className="steps">
        <li>받은 <strong>ValleyLog.zip</strong>을 게임의 <strong>Mods</strong> 폴더에 압축 해제</li>
        <li>SMAPI로 게임을 켜고 <strong>세이브 열기</strong></li>
        <li>게임에 <strong>“Valley Log 연결됨”</strong> 알림이 뜨면 완료</li>
      </ol>
      <p className="muted small">받은 지 30일 안에 연결해 주세요. 그때까지 연결하지 않은 농장은 자동으로 지워져요.</p>
      <Link to="/install" className="small install-link">설치 가이드 자세히 보기</Link>
    </div>
  )
}
