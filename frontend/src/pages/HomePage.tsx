import { ArrowRight, Check, Copy, Download, Fish, Heart, Landmark, Radio, Sprout } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, api, type CreatedFarm } from '../api'
import { loadRecentFarms } from '../recentFarms'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function HomePage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [created, setCreated] = useState<CreatedFarm | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState('')
  const recent = loadRecentFarms()

  async function register(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      setCreated(await api.createFarm(name.trim()))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setCreating(false)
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
      </header>

      <section className="hero">
        <span className="pill"><Radio size={14} /> 모드 연동 실시간 트래커</span>
        <h1>스타듀밸리 진행도를<br />플레이하면서 바로 확인하세요</h1>
        <p className="muted">
          게임에 모드를 넣어 두면 물고기 도감, 박물관 기증, 주민 호감도가 실시간으로 반영돼요.
          세이브 파일을 올릴 필요가 없어요.
        </p>
        <ul className="feature-row">
          <li><Fish size={16} /> 물고기</li>
          <li><Landmark size={16} /> 박물관</li>
          <li><Heart size={16} /> 호감도</li>
        </ul>
      </section>

      {error && <p className="alert error">{error}</p>}

      <div className="home-grid">
        <section className="card stack">
          <div>
            <h2 className="title-sm">새 농장 등록</h2>
            <p className="muted small">모드에 넣을 토큰을 발급받아요.</p>
          </div>
          {!created ? (
            <form onSubmit={register} className="stack">
              <label className="field">
                <span>농장 이름 <span className="muted">(선택)</span></span>
                <input value={name} maxLength={100} placeholder="달빛 농장" onChange={(e) => setName(e.target.value)} />
              </label>
              <button type="submit" className="btn primary" disabled={creating}>
                {creating ? '등록 중…' : '토큰 발급받기'}
              </button>
            </form>
          ) : (
            <RegisteredFarm created={created} />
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

function RegisteredFarm({ created }: { created: CreatedFarm }) {
  const [copied, setCopied] = useState(false)
  const [importState, setImportState] = useState<string | null>(null)
  const [downloadState, setDownloadState] = useState<string | null>(null)
  const configJson = JSON.stringify({ ServerUrl: window.location.origin, IngestToken: created.ingestToken }, null, 2)

  async function copy() {
    await navigator.clipboard.writeText(created.ingestToken)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function downloadMod() {
    setDownloadState(null)
    try {
      const { blob, installId } = await api.downloadModPackage(created.ingestToken)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ValleyLog.zip'
      link.click()
      URL.revokeObjectURL(url)
      setDownloadState(
        `받은 ZIP을 게임의 Mods 폴더에 압축 해제하고 SMAPI로 게임을 실행하세요.` +
          (installId ? ` SMAPI 콘솔에 설치 ID ${installId}가 표시돼요.` : ''),
      )
    } catch (err) {
      setDownloadState(
        err instanceof ApiError && err.status === 503
          ? '서버에 모드 빌드가 아직 없어요. 아래 설정 예시로 직접 설정해 주세요.'
          : `다운로드 실패: ${(err as Error).message}`,
      )
    }
  }

  async function importSave(file: File | undefined) {
    if (!file) return
    setImportState('업로드 중…')
    try {
      await api.importSave(created.ingestToken, file)
      setImportState('가져왔어요. 대시보드에서 확인하세요.')
    } catch (err) {
      setImportState(`실패: ${(err as Error).message}`)
    }
  }

  return (
    <div className="stack">
      <p className="alert warning">
        토큰은 지금 한 번만 표시돼요. 모드 ZIP에도 토큰이 들어 있으니 다른 사람과 공유하지 마세요.
      </p>
      <div className="stack-sm">
        <button type="button" className="btn primary" onClick={downloadMod}>
          <Download size={16} /> 내 농장 전용 모드 다운로드
        </button>
        {downloadState && <p className="muted small">{downloadState}</p>}
      </div>
      <span className="label">직접 설정하려면</span>
      <div className="token-row">
        <code className="code-inline token">{created.ingestToken}</code>
        <button type="button" className="btn icon" onClick={copy} aria-label="토큰 복사">
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
      <details className="details">
        <summary>모드 설정 예시 (config.json)</summary>
        <pre className="code-block">{configJson}</pre>
      </details>
      <label className="field">
        <span>기존 진행도 가져오기 <span className="muted">(선택, 세이브 파일)</span></span>
        <input type="file" onChange={(e) => importSave(e.target.files?.[0])} />
      </label>
      {importState && <p className="muted small">{importState}</p>}
      <Link to={`/farms/${created.farmId}`} className="btn">대시보드 열기 <ArrowRight size={16} /></Link>
    </div>
  )
}
