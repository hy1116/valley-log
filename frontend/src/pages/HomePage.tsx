import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, type CreatedFarm } from '../api'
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
    const id = openId.trim().split('/').filter(Boolean).pop() ?? ''
    if (UUID.test(id)) navigate(`/farms/${id.toLowerCase()}`)
    else setError('농장 ID 형식이 올바르지 않아요.')
  }

  return (
    <div className="app">
      <nav className="topbar">
        <Link to="/" className="brand">🌱 Valley Log</Link>
      </nav>
      <main className="container">
        <section className="hero">
          <h1>스타듀밸리 진행도를 실시간으로</h1>
          <p>
            게임에 모드를 넣어 두면 물고기 도감, 박물관 기증, 주민 호감도가 플레이하는 동안 바로바로 반영돼요.
            세이브 파일을 올릴 필요가 없어요.
          </p>
        </section>

        {error && <p className="error">{error}</p>}

        <div className="home-grid">
          <section className="card">
            <h2>새 농장 등록</h2>
            {!created ? (
              <form onSubmit={register} className="stack">
                <label className="field">
                  농장 이름 (선택)
                  <input value={name} maxLength={100} placeholder="예: 달빛 농장" onChange={(e) => setName(e.target.value)} />
                </label>
                <button type="submit" className="button primary" disabled={creating}>
                  {creating ? '등록 중…' : '농장 등록하고 토큰 받기'}
                </button>
              </form>
            ) : (
              <RegisteredFarm created={created} />
            )}
          </section>

          <section className="card">
            <h2>내 농장 열기</h2>
            <form onSubmit={open} className="stack">
              <label className="field">
                농장 ID 또는 대시보드 주소
                <input value={openId} onChange={(e) => setOpenId(e.target.value)} placeholder="xxxxxxxx-xxxx-…" />
              </label>
              <button type="submit" className="button">열기</button>
            </form>
            {recent.length > 0 && (
              <>
                <h3>최근 본 농장</h3>
                <ul className="recent">
                  {recent.map((farm) => (
                    <li key={farm.id}>
                      <Link to={`/farms/${farm.id}`}>{farm.name ?? farm.id}</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

function RegisteredFarm({ created }: { created: CreatedFarm }) {
  const [copied, setCopied] = useState(false)
  const [importState, setImportState] = useState<string | null>(null)
  const configJson = JSON.stringify(
    { ServerUrl: window.location.origin, IngestToken: created.ingestToken },
    null,
    2,
  )

  async function copy() {
    await navigator.clipboard.writeText(created.ingestToken)
    setCopied(true)
  }

  async function importSave(file: File | undefined) {
    if (!file) return
    setImportState('업로드 중…')
    try {
      await api.importSave(created.ingestToken, file)
      setImportState('가져왔어요! 대시보드에서 확인하세요.')
    } catch (err) {
      setImportState(`실패: ${(err as Error).message}`)
    }
  }

  return (
    <div className="stack">
      <p className="warning">
        ⚠️ 이 토큰은 지금 한 번만 보여요. 모드 설정에 넣을 때까지 안전한 곳에 보관하세요.
      </p>
      <div className="token-row">
        <code className="token">{created.ingestToken}</code>
        <button type="button" className="button" onClick={copy}>{copied ? '복사됨' : '복사'}</button>
      </div>
      <details>
        <summary>모드 설정 파일(config.json) 예시</summary>
        <pre className="code">{configJson}</pre>
      </details>
      <label className="field">
        기존 진행도 가져오기 (선택): 세이브 파일 업로드
        <input type="file" onChange={(e) => importSave(e.target.files?.[0])} />
      </label>
      {importState && <p className="hint">{importState}</p>}
      <Link to={`/farms/${created.farmId}`} className="button primary">대시보드 열기</Link>
    </div>
  )
}
