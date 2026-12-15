import { ArrowRight, Check, Copy, Download, Radio, Sprout, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError, api, type CreatedFarm } from '../api'
import InstallSteps from '../components/InstallSteps'
import { forgetFarm, loadRecentFarms } from '../recentFarms'
import { SECTIONS } from '../sections'

interface Registration {
  farm: CreatedFarm
  /** Install id of the downloaded package; null if the server has no mod build yet. */
  installId: string | null
}

/** Triggers a browser download of the farm's preconfigured mod; returns its install id. */
async function downloadMod(token: string): Promise<string | null> {
  const { blob, installId } = await api.downloadModPackage(token)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'ValleyLog.zip'
  link.click()
  URL.revokeObjectURL(url)
  return installId
}

export default function HomePage() {
  const [registration, setRegistration] = useState<Registration | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent, setRecent] = useState(loadRecentFarms)

  async function register() {
    setWorking(true)
    setError(null)
    try {
      const farm = await api.createFarm()
      let installId: string | null = null
      try {
        installId = await downloadMod(farm.ingestToken)
      } catch (err) {
        // Without a mod build on the server the farm still works with manual setup.
        if (!(err instanceof ApiError && err.status === 503)) throw err
      }
      setRegistration({ farm, installId })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429
        ? '농장을 너무 많이 만들었어요. 1시간 뒤에 다시 시도해 주세요.'
        : (err as Error).message)
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><Sprout size={20} /> Valley Log</Link>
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
        <section className="card stack">
          <div>
            <h2 className="title-sm">시작하기</h2>
            <p className="muted small">내 농장 전용 모드를 받아요. 연동 설정이 미리 들어 있어요.</p>
          </div>
          {!registration ? (
            <button type="button" className="btn primary" disabled={working} onClick={register}>
              <Download size={16} /> {working ? '준비 중…' : '모드 다운로드'}
            </button>
          ) : (
            <Registered registration={registration} />
          )}
        </section>

        {recent.length > 0 && (
          <section className="card stack">
            <div>
              <h2 className="title-sm">최근 본 농장</h2>
              <p className="muted small">이 브라우저에서 열어 본 농장이에요. 목록에서 지워도 농장은 그대로 있어요.</p>
            </div>
            <ul className="link-list">
              {recent.map((farm) => (
                <li key={farm.id}>
                  <Link to={`/farms/${farm.id}`}>
                    <span>{farm.name ?? farm.id}</span>
                    <ArrowRight size={14} />
                  </Link>
                  <button type="button" className="link-remove" onClick={() => setRecent(forgetFarm(farm.id))}
                    aria-label={`${farm.name ?? farm.id} 목록에서 삭제`} title="목록에서 삭제">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <p className="muted small home-hint">
        농장 주소를 잊으셨나요? 게임을 켜면 SMAPI 콘솔의 <strong>Valley Log dashboard</strong> 옆에 나와요. <Link to="/install">설치 가이드</Link>
      </p>
    </div>
  )
}

function Registered({ registration }: { registration: Registration }) {
  const { farm } = registration
  const [installId, setInstallId] = useState(registration.installId)
  const [copied, setCopied] = useState(false)
  const [importState, setImportState] = useState<string | null>(null)
  const modAvailable = registration.installId != null
  const configJson = JSON.stringify(
    { ServerUrl: window.location.origin, IngestToken: farm.ingestToken, FarmId: farm.farmId },
    null,
    2,
  )

  async function redownload() {
    setInstallId(await downloadMod(farm.ingestToken))
  }

  async function copy() {
    await navigator.clipboard.writeText(farm.ingestToken)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function importSave(file: File | undefined) {
    if (!file) return
    setImportState('업로드 중…')
    try {
      await api.importSave(farm.ingestToken, file)
      setImportState('가져왔어요. 대시보드에서 확인하세요.')
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setImportState(status === 429 ? '너무 많이 올렸어요. 1시간 뒤에 다시 시도해 주세요.'
        : status === 413 ? '파일이 너무 커요. 50MB까지 올릴 수 있어요.'
        : `실패: ${(err as Error).message}`)
    }
  }

  return (
    <div className="stack">
      {modAvailable ? (
        <>
          <p className="alert success">
            <Check size={16} /> 모드를 받았어요{installId && <> · 설치 ID <strong className="mono">{installId}</strong></>}
          </p>
          <InstallSteps />
          <p className="muted small">대시보드를 열어 두면 게임이 연결되는 순간 자동으로 바뀌어요.</p>
          <div className="row">
            <Link to={`/farms/${farm.farmId}`} className="btn primary">대시보드 열기 <ArrowRight size={16} /></Link>
            <button type="button" className="btn" onClick={redownload}><Download size={16} /> 다시 받기</button>
          </div>
          <p className="muted small">
            다시 받으면 설치 ID가 새로 바뀌고 세이브 연결도 처음부터 다시 해요. 이미 설치했다면 농장 대시보드의 <strong>업데이트 받기</strong>로 버전만 올리세요.
          </p>
          <p className="muted small">
            대시보드 주소는 게임을 켤 때마다 SMAPI 콘솔에도 나와요. 모드 ZIP에는 내 농장 열쇠가 들어 있으니 다른 사람과 공유하지 마세요.
          </p>
        </>
      ) : (
        <>
          <p className="alert warning">
            아직 이 서버에 모드 빌드가 없어서 자동 설정 ZIP을 만들 수 없어요. 아래 고급 설정으로 직접 연동해 주세요.
          </p>
          <Link to={`/farms/${farm.farmId}`} className="btn primary">대시보드 열기 <ArrowRight size={16} /></Link>
        </>
      )}

      <details className="details" open={!modAvailable}>
        <summary>고급: 직접 설정하기</summary>
        <div className="stack-sm details-body">
          <p className="muted small">토큰은 이 화면을 떠나면 다시 볼 수 없어요.</p>
          <div className="token-row">
            <code className="code-inline token">{farm.ingestToken}</code>
            <button type="button" className="btn icon" onClick={copy} aria-label="토큰 복사">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
          <pre className="code-block">{configJson}</pre>
        </div>
      </details>

      <details className="details">
        <summary>기존 진행도 가져오기 (세이브 파일)</summary>
        <div className="stack-sm details-body">
          <input type="file" onChange={(e) => importSave(e.target.files?.[0])} />
          {importState && <p className="muted small">{importState}</p>}
        </div>
      </details>
    </div>
  )
}
