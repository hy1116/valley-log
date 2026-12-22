import { Link } from 'react-router'
import Brand from '../components/Brand'

/** 개인정보 처리방침. 서버의 AccessLog, FeedbackRetention, ModErrors와 내용을 맞춘다. */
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
      <main className="guide-page stack-lg policy">
        <div>
          <h1 className="title">개인정보 처리방침</h1>
          <p className="muted">Valley Log는 개인이 운영하는 비공식 팬 사이트예요. 회원가입이 없고, 아래 정보만 다뤄요.</p>
          <p className="muted small">2026년 12월 16일부터 적용</p>
        </div>
        <section className="stack-sm">
          <h2 className="title-sm">1. 무엇을, 왜, 언제까지 보관하나요</h2>
          <h3 className="group-title">IP 주소 · 30일</h3>
          <p>다른 사람이 농장 데이터를 바꾸거나 사이트를 악용하는 일을 막기 위해, 아래 일이 있을 때 시각과 IP 주소를 기록해요.</p>
          <ul>
            <li>농장 만들기, 모드 다운로드, 열쇠 새로 발급, 세이브 파일 업로드</li>
            <li>게임 동기화를 처음 했거나 동기화하는 IP가 바뀌었을 때</li>
            <li>댓글·공략 쓰기, 고치기, 지우기</li>
            <li>농장 방명록 쓰기, 지우기, 열고 닫기</li>
            <li>잘못된 열쇠를 썼거나 너무 자주 요청해서 거절됐을 때</li>
          </ul>
          <p>대시보드나 글을 보기만 하는 것은 기록하지 않아요.</p>
          <h3 className="group-title">피드백에 적은 이메일 · 6개월</h3>
          <p>답장할 때만 써요. 적지 않아도 피드백을 보낼 수 있어요. 피드백 내용과 운영자의 답변은 사이트를 고치고 답변을 보여 주는 데 쓰려고 계속 보관하고, 운영자와 피드백을 보낸 브라우저에서만 볼 수 있어요. 계속 보관하니, 내용에는 개인정보를 적지 말아 주세요.</p>
          <h3 className="group-title">농장 정보 · 지워 달라고 할 때까지</h3>
          <p>모드나 세이브 파일로 보낸 농부 이름, 진행도, 진행 중인 퀘스트, 가지고 있는 아이템, 설치된 모드 목록, 대시보드에서 정하거나 직접 적은 목표와 달성한 날짜, 직접 붙인 농장 이름 등이에요. 대시보드를 보여 주는 데 쓰고, 농장 주소를 아는 사람은 누구나 볼 수 있어요. 다만 목표, 보관함, 모드 탭은 농장 주인이 “나만 보기”로 돌리면 주인으로 확인된 브라우저에만 보내요.</p>
          <h3 className="group-title">농장 사진 · 새 사진이 오거나 끌 때까지</h3>
          <p>모드 1.8.0부터는 게임 속 하루에 한 번 농장 전체를 찍어 보내요. 게임 속 농장 모습만 담기고, 컴퓨터 화면이나 다른 파일은 보내지 않아요. 대시보드에 보여 주는 데 쓰고, 농장 주소를 아는 사람은 누구나 볼 수 있어요. 가장 최근 사진 한 장과 찍은 날의 게임 속 날짜만 보관해요.</p>
          <h3 className="group-title">모드 오류 · 90일</h3>
          <p>모드 1.9.0부터는 Valley Log 모드에서 오류가 나면 고칠 수 있게 자동으로 보내요. 어느 농장에서 났는지와 아래 내용만 담기고, 운영자만 볼 수 있어요.</p>
          <ul>
            <li>오류의 종류와 내용, 오류가 난 프로그램 위치(다른 모드의 이름이 들어 있을 수 있어요)</li>
            <li>Valley Log 모드·SMAPI·게임의 버전, 윈도우나 macOS 같은 운영체제와 그 버전</li>
          </ul>
          <p>컴퓨터 사용자 이름이 든 폴더 이름과 농장 열쇠는 지우고 보내요. 마지막으로 같은 오류를 받은 날부터 90일 동안 보관하고, 농장을 지우면 함께 지워져요.</p>
          <p>원하지 않으면 모드 폴더의 config.json에서 ReportErrors를 false로 바꾸면 돼요.</p>
          <h3 className="group-title">댓글과 공략 · 지울 때까지</h3>
          <p>글을 쓸 때의 농장 이름과 내용을 보관하고, 누구나 볼 수 있어요. 예전에 닉네임으로 쓴 글은 닉네임이 그대로 보여요. 글을 쓴 브라우저에서 직접 지울 수 있고, 농장을 지워도 글은 남아요.</p>
          <h3 className="group-title">농장 방명록 · 지울 때까지</h3>
          <p>글쓴이의 농장 이름(예전 글은 닉네임)과 내용, 글을 쓸 때의 농장 속 날짜를 보관하고, 농장 주소를 아는 사람은 누구나 볼 수 있어요. 글을 쓴 브라우저에서 직접 지울 수 있고, 농장 주인도 지울 수 있어요. 농장을 지우면 함께 지워져요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">2. 어떻게 지우나요</h2>
          <p>IP 주소와 이메일, 모드 오류는 보관 기간이 지나면 하루 안에 데이터베이스에서 자동으로 지워요.</p>
          <p>농장 사진은 대시보드에서 사진을 눌러 크게 연 뒤 “사진 끄기”를 누르면 바로 지워지고, 그 뒤로는 받지 않아요. 이 버튼은 농장 주인으로 확인된 브라우저에서만 보여요. 게임에서 F8 키로 대시보드를 열면 확인돼요. 농장을 지우면 사진도 함께 지워져요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">3. 다른 곳에 주나요</h2>
          <p>팔거나 다른 사람에게 제공하지 않아요. 법에 따라 요구받은 경우만 예외예요.</p>
          <p>다만 사이트를 안전하게 연결하려고 미국 회사의 서비스를 쓰고 있어서, 접속할 때 정보가 해외를 거칠 수 있어요.</p>
          <ul>
            <li>받는 곳: Cloudflare, Inc. (미국) · <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">개인정보 처리방침과 연락처</a></li>
            <li>항목: IP 주소와 브라우저 정보, 사이트와 주고받는 내용</li>
            <li>목적: 접속 중계와 공격 차단</li>
            <li>시기와 방법: 사이트를 이용할 때마다 암호화된 통신으로 전송</li>
            <li>보관 기간: Cloudflare의 방침에 따라요</li>
          </ul>
          <p>원하지 않으면 사이트와 모드를 쓰지 않으면 돼요. 이 서비스 없이는 사이트에 접속할 수 없어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">4. 만 14세 미만</h2>
          <p>만 14세 미만의 이메일은 받지 않아요. 피드백을 보낼 때 이메일 칸을 비워 주세요. 받은 것을 알게 되면 바로 지워요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">5. 농장 열쇠</h2>
          <p>열쇠는 이 사이트에 농장 데이터를 보낼 때만 쓰여요. 다른 사람이 알게 되더라도 이 사이트의 농장 데이터가 덮어씌워질 수 있을 뿐, 게임 세이브나 PC에는 영향이 없고 열쇠에 개인정보도 들어 있지 않아요.</p>
          <p>열쇠는 농장의 모드 탭에서 언제든 새로 발급할 수 있어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">6. 브라우저에 저장하는 것</h2>
          <p>최근 본 농장, 비교하려고 추가한 친구 농장, 화면 설정, 보낸 피드백의 답변을 볼 때나 내 농장의 이름으로 글을 쓰거나, 내가 쓴 글을 지우거나, 내 농장의 이름과 목표, 방명록, 사진을 관리할 때 필요한 값은 이 브라우저에만 저장돼요. 브라우저의 사이트 데이터를 지우면 사라져요. 광고나 방문 분석 도구는 쓰지 않아요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">7. 안전하게 지키는 방법</h2>
          <p>모든 통신은 암호화하고, 데이터베이스는 외부에서 접속할 수 없게 해 두었어요. 농장 열쇠는 원래 값을 알 수 없는 형태로만 저장하고, IP 기록과 이메일, 모드 오류는 운영자만 볼 수 있어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">8. 내 정보에 대한 권리와 문의</h2>
          <p>내 정보를 보거나, 고치거나, 지우거나, 쓰지 말아 달라고 요청할 수 있어요. 개인정보는 Valley Log 운영자가 직접 관리하니 <Link to="/feedback" state={{ from: '/privacy' }}>피드백</Link>으로 알려 주세요. 농장에 관한 요청이면 농장 주소도 함께 적어 주세요.</p>
          <p>도움이 더 필요하면 개인정보침해 신고센터(<a href="https://privacy.kisa.or.kr" target="_blank" rel="noopener noreferrer">privacy.kisa.or.kr</a>, 국번 없이 118)에 상담할 수 있어요.</p>
        </section>
        <section className="stack-sm">
          <h2 className="title-sm">9. 방침이 바뀌면</h2>
          <p>내용이 바뀌면 <Link to="/notices">공지</Link>에 먼저 알려 드려요.</p>
        </section>
      </main>
    </div>
  )
}
