import { ArrowRight, Download, Radio, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, api } from '../api'
import Brand from '../components/Brand'
import SendToPc from '../components/SendToPc'
import { isMobile } from '../device'
import { downloadMod } from '../modDownload'
import { claimGuestbook } from '../guestbook'
import { setNewFarm, type NewFarm } from '../newFarm'
import { forgetFarm, loadRecentFarms, rememberFarm, type RecentFarm } from '../recentFarms'
import { SECTIONS } from '../sections'

export default function HomePage() {
  const [mobile] = useState(isMobile)
  const navigate = useNavigate()
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent, setRecent] = useState(loadRecentFarms)
  const hasOwn = recent.some((farm) => farm.mine)
  // The player's own farms come before those only looked at.
  const [first, ...rest] = [...recent.filter((farm) => farm.mine), ...recent.filter((farm) => !farm.mine)]
  const forget = (id: string) => setRecent(forgetFarm(id))

  /** Makes a farm, downloads its mod and opens its dashboard, which waits for the game. */
  async function register() {
    setWorking(true)
    setError(null)
    try {
      const farm = await api.createFarm()
      // Listed right away, so the farm can be found again even if its dashboard is never opened.
      rememberFarm({ id: farm.farmId, name: '새 농장', mine: true })
      // An extra: without it the owner can still prove it with the key later.
      void claimGuestbook(farm.farmId, farm.ingestToken).catch(() => {})
      let installId: string | null = null
      let download: NewFarm['download'] = 'done'
      try {
        installId = await downloadMod(farm.ingestToken)
      } catch (err) {
        // The farm exists by now: its dashboard offers the download again, or manual setup without a mod build (503).
        download = err instanceof ApiError && err.status === 503 ? 'unavailable' : 'failed'
      }
      setNewFarm({ ...farm, installId, download })
      navigate(`/farms/${farm.farmId}`)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429
        ? '농장을 너무 많이 만들었어요. 1시간 뒤에 다시 시도해 주세요.'
        : (err as Error).message)
      setWorking(false)
    }
  }

  return (
    <div className="home">
      <header className="home-nav">
        <Brand />
        <nav className="home-nav-links">
          <Link to="/notices" className="home-nav-link">공지</Link>
          <Link to="/install" className="home-nav-link">설치 가이드</Link>
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: '/' }} className="home-nav-link">피드백</Link>
        </nav>
      </header>

      <section className="hero">
        <span className="pill"><Radio size={14} /> 모드 연동 실시간 트래커</span>
        <h1>스타듀밸리 진행도를<br />플레이하면서 바로 확인하세요</h1>
        <p className="muted">
          모드만 넣으면 설정 없이 진행도가 실시간으로 반영돼요.<br />
          링크 하나로 친구에게 내 농장을 공유할 수도 있어요.
        </p>
        <ul className="feature-row">
          {SECTIONS.filter((section) => section.id !== 'overview').map(({ id, label, icon: Icon, beta }) => (
            <li key={id}><Icon size={16} /> {label}{beta && <span className="beta-tag">beta</span>}</li>
          ))}
        </ul>
      </section>

      {error && <p className="alert error">{error}</p>}

      <div className="home-grid">
        {first && (
          <section className="card stack">
            <div>
              <h2 className="title-sm">농장 이어보기</h2>
              <p className="muted small">이 브라우저에서 만들거나 열어 본 농장이에요. 목록에서 지워도 농장은 그대로 있어요.</p>
            </div>
            <div className="first-farm">
              <Link to={`/farms/${first.id}`} className="btn primary">
                <span>{first.name ?? first.id} 대시보드 열기</span> <ArrowRight size={16} />
              </Link>
              <button type="button" className="btn icon" onClick={() => forget(first.id)}
                aria-label={`${first.name ?? first.id} 목록에서 삭제`} title="목록에서 삭제">
                <X size={14} />
              </button>
            </div>
            {rest.length > 0 && <FarmList farms={rest} onForget={forget} />}
          </section>
        )}

        <section className="card stack">
          {mobile ? (
            <>
              <div>
                <h2 className="title-sm">모드는 PC에서 받아야 해요</h2>
                <p className="muted small">스타듀밸리와 SMAPI가 설치된 PC에서 이 사이트를 열고 모드를 받으세요. 연동한 뒤에는 휴대폰에서도 진행도를 볼 수 있어요.</p>
              </div>
              <SendToPc />
              <p className="muted small">
                PC로 직접 옮길 수 있다면 <button type="button" className="text-button" disabled={working} onClick={register}>{working ? '준비 중…' : '이 기기에 모드 받기'}</button>
              </p>
            </>
          ) : (
            <>
              <div>
                <h2 className="title-sm">{hasOwn ? '새 농장 만들기' : '시작하기'}</h2>
                <p className="muted small">
                  {hasOwn
                    ? '다른 세이브를 따로 기록하거나, 연결하기 전에 받은 ZIP을 잃어버렸을 때만 받으세요. 모드 버전만 올리려면 내 농장의 모드 탭에서 업데이트를 받으세요.'
                    : '내 농장 전용 모드를 받아요. 연동 설정이 미리 들어 있고, 받으면 내 대시보드가 바로 열려요.'}
                </p>
              </div>
              <button type="button" className={`btn${hasOwn ? '' : ' primary'}`} disabled={working} onClick={register}>
                <Download size={16} /> {working ? '준비 중…' : hasOwn ? '새 농장 모드 다운로드' : '모드 다운로드'}
              </button>
            </>
          )}
        </section>
      </div>
      <p className="muted small home-hint">
        농장 주소를 잊으셨나요? 게임을 켜면 SMAPI 콘솔의 <strong>Valley Log dashboard</strong> 옆에 나와요. <Link to="/install">설치 가이드</Link>
      </p>
      <footer className="muted small home-hint">
        <p>스타듀밸리를 좋아하는 이용자가 만든 비공식 팬 사이트예요. ConcernedApe와 관련이 없고, 게임 이름과 이미지의 권리는 ConcernedApe에 있어요.</p>
        <p>{recent.some((farm) => farm.linked) && <><Link to="/app">앱으로 설치</Link> · </>}<Link to="/privacy">개인정보 처리방침</Link></p>
      </footer>
    </div>
  )
}

function FarmList({ farms, onForget }: { farms: RecentFarm[]; onForget: (id: string) => void }) {
  return (
    <ul className="link-list">
      {farms.map((farm) => (
        <li key={farm.id}>
          <Link to={`/farms/${farm.id}`}>
            <span>{farm.name ?? farm.id}</span>
            <ArrowRight size={14} />
          </Link>
          <button type="button" className="link-remove" onClick={() => onForget(farm.id)}
            aria-label={`${farm.name ?? farm.id} 목록에서 삭제`} title="목록에서 삭제">
            <X size={14} />
          </button>
        </li>
      ))}
    </ul>
  )
}
