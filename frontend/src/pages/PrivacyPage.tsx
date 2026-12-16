import { Link } from 'react-router'
import Brand from '../components/Brand'

/** What the site stores. Keep it in step with AccessLog on the server. */
export default function PrivacyPage() {
  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/notices" className="home-nav-link">공지</Link>
          <Link to="/feedback" state={{ from: '/privacy' }} className="home-nav-link">피드백</Link>
        </nav>
      </header>
      <main className="guide-page stack-lg">
        <div>
          <h1 className="title">개인정보 안내</h1>
          <p className="muted">Valley Log가 무엇을 왜 보관하는지 적어 두었어요.</p>
        </div>
        <section className="stack-sm">
          <h2 className="title-sm">IP 주소 · 30일 보관</h2>
          <p>다른 사람이 농장 데이터를 바꾸거나 사이트를 악용하는 일을 막기 위해, 아래 일이 있을 때 시각과 IP 주소를 기록하고, 30일이 지나면 자동으로 지워요.</p>
          <ul>
            <li>농장 만들기, 모드 다운로드, 열쇠 새로 발급, 세이브 파일 업로드</li>
            <li>게임 동기화를 처음 했거나 동기화하는 IP가 바뀌었을 때</li>
            <li>댓글·공략 쓰기, 고치기, 지우기</li>
            <li>잘못된 열쇠를 썼거나 너무 자주 요청해서 거절됐을 때</li>
          </ul>
          <p>대시보드나 글을 보기만 하는 것은 기록하지 않아요. 이 기록은 운영자만 볼 수 있어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">직접 보낸 내용</h2>
          <ul>
            <li>모드나 세이브 파일로 보낸 농장 정보(농부 이름, 진행도, 설치된 모드 목록 등). 농장 주소를 아는 사람은 누구나 볼 수 있어요.</li>
            <li>댓글과 공략의 닉네임과 내용. 누구나 볼 수 있어요.</li>
            <li>피드백 내용과 적어 준 연락처. 운영자만 볼 수 있어요.</li>
          </ul>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">농장 열쇠</h2>
          <p>열쇠는 이 사이트에 농장 데이터를 보낼 때만 쓰여요. 다른 사람이 알게 되더라도 이 사이트의 농장 데이터가 덮어씌워질 수 있을 뿐, 게임 세이브나 PC에는 영향이 없고 열쇠에 개인정보도 들어 있지 않아요.</p>
          <p>열쇠는 농장의 모드 탭에서 언제든 새로 발급할 수 있어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">그 밖에</h2>
          <p>사이트는 Cloudflare를 거쳐 제공돼요. 최근 본 농장이나 화면 설정은 서버가 아니라 이 브라우저에만 저장돼요.</p>
          <p>지우고 싶은 정보나 궁금한 점은 <Link to="/feedback" state={{ from: '/privacy' }}>피드백</Link>으로 알려 주세요.</p>
        </section>
      </main>
    </div>
  )
}
