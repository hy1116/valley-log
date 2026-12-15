import { ArrowRight, Check, CookingPot, Copy, Download, Fish, Heart, Landmark, Radio, Sprout } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, api, type CreatedFarm } from '../api'
import { loadRecentFarms } from '../recentFarms'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [registration, setRegistration] = useState<Registration | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState('')
  const recent = loadRecentFarms()

  async function register(e: FormEvent) {
    e.preventDefault()
    setWorking(true)
    setError(null)
    try {
      const farm = await api.createFarm(name.trim())
      let installId: string | null = null
      try {
        installId = await downloadMod(farm.ingestToken)
      } catch (err) {
        // Without a mod build on the server the farm still works with manual setup.
        if (!(err instanceof ApiError && err.status === 503)) throw err
      }
      setRegistration({ farm, installId })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setWorking(false)
    }
  }

  function open(e: FormEvent) {
    e.preventDefault()
    // Accept a bare id or a pasted dashboard URL.
    const id = openId.trim().split('/').filter(Boolean).find((part) => UUID.test(part)) ?? ''
    if (id) navigate(`/farms/${id.toLowerCase()}`)
    else setError('농장 ID 형식이 올바르지 않아요.')
  }

  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><Sprout size={20} /> Valley Log</Link>
        <nav className="home-nav-links">
          <Link to="/guides" className="home-nav-link">공략 게시판</Link>
          <Link to="/feedback" state={{ from: '/' }} className="home-nav-link">피드백</Link>
        </nav>
      </header>

      <section className="hero">
        <span className="pill"><Radio size={14} /> 모드 연동 실시간 트래커</span>
        <h1>스타듀밸리 진행도를<br />플레이하면서 바로 확인하세요</h1>
        <p className="muted">
          모드를 받아 Mods 폴더에 넣기만 하면 물고기·요리 도감, 박물관 기증, 주민 호감도가 실시간으로 반영돼요.
          설정할 것도, 세이브 파일을 올릴 필요도 없어요.
        </p>
        <ul className="feature-row">
          <li><Fish size={16} /> 물고기</li>
          <li><CookingPot size={16} /> 요리</li>
          <li><Landmark size={16} /> 박물관</li>
          <li><Heart size={16} /> 호감도</li>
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
            <form onSubmit={register} className="stack">
              <label className="field">
                <span>농장 이름 <span className="muted">(선택)</span></span>
                <input value={name} maxLength={100} placeholder="달빛 농장" onChange={(e) => setName(e.target.value)} />
              </label>
              <button type="submit" className="btn primary" disabled={working}>
                <Download size={16} /> {working ? '준비 중…' : '모드 다운로드'}
              </button>
            </form>
          ) : (
            <Registered registration={registration} />
          )}
        </section>

        <section className="card stack">
          <div>
            <h2 className="title-sm">내 농장 열기</h2>
            <p className="muted small">농장 ID나 대시보드 주소를 붙여 넣으세요.</p>
          </div>
          <form onSubmit={open} className="stack">
            <label className="field">
              <span>농장 ID</span>
              <input value={openId} onChange={(e) => setOpenId(e.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-…" />
            </label>
            <button type="submit" className="btn">열기</button>
          </form>
          {recent.length > 0 && (
            <div className="stack-sm">
              <span className="label">최근 본 농장</span>
              <ul className="link-list">
                {recent.map((farm) => (
                  <li key={farm.id}>
                    <Link to={`/farms/${farm.id}`}>
                      <span>{farm.name ?? farm.id}</span>
                      <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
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
      setImportState(`실패: ${(err as Error).message}`)
    }
  }

  return (
    <div className="stack">
      {modAvailable ? (
        <>
          <p className="alert success">
            <Check size={16} /> 모드를 받았어요{installId && <> · 설치 ID <strong className="mono">{installId}</strong></>}
          </p>
          <ol className="steps">
            <li>받은 <strong>ValleyLog.zip</strong>을 게임의 <strong>Mods</strong> 폴더에 압축 해제</li>
            <li>SMAPI로 게임 실행</li>
            <li>SMAPI 콘솔에 설치 ID가 보이면 연동 완료</li>
          </ol>
          <div className="row">
            <Link to={`/farms/${farm.farmId}`} className="btn primary">대시보드 열기 <ArrowRight size={16} /></Link>
            <button type="button" className="btn" onClick={redownload}><Download size={16} /> 다시 받기</button>
          </div>
          <p className="muted small">
            다시 받으면 설치 ID가 새로 바뀌고 세이브 연결도 처음부터 다시 해요. 이미 설치했다면 농장 대시보드의 <strong>업데이트 받기</strong>로 버전만 올리세요.
          </p>
          <p className="muted small">
            이 대시보드 주소를 저장해 두세요. 모드 ZIP에는 내 농장 열쇠가 들어 있으니 다른 사람과 공유하지 마세요.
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
