import { Check, Copy, Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ApiError, api } from '../api'
import { downloadMod } from '../modDownload'
import { claimGuestbook } from '../guestbook'
import { dropNewFarm } from '../newFarm'

/** Replaces the farm's key, which needs the current one: the dashboard itself is open to anyone with the link. */
export default function ReplaceKey({ farmId }: { farmId: string }) {
  const { pathname } = useLocation()
  const [key, setKey] = useState('')
  const [newKey, setNewKey] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function replace(e: FormEvent) {
    e.preventDefault()
    if (!window.confirm('열쇠를 새로 발급할까요? 지금 열쇠는 바로 쓸 수 없게 되고, 게임의 모드 설정도 바꿔야 해요.')) return
    setWorking(true)
    setError(null)
    try {
      const { ingestToken } = await api.replaceKey(farmId, key.trim())
      setNewKey(ingestToken)
      // The old key's browsers were shut out of the guestbook; this one holds the new key.
      void claimGuestbook(farmId, ingestToken).catch(() => {})
      setKey('')
      dropNewFarm(farmId)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401
        ? '이 농장의 지금 열쇠가 아니에요. config.json의 IngestToken 값을 확인해 주세요.'
        : '새로 발급하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
    } finally {
      setWorking(false)
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(newKey!)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function download() {
    setError(null)
    try {
      await downloadMod(newKey!)
    } catch {
      setError('모드를 받지 못했어요. 위의 새 열쇠를 복사해서 config.json에 직접 넣어 주세요.')
    }
  }

  return (
    <details className="details card" open={newKey != null || undefined}>
      <summary>농장 열쇠 새로 발급</summary>
      <div className="stack details-body">
        {newKey == null ? (
          <>
            <p className="muted small">
              모드 ZIP이나 열쇠를 다른 사람에게 보냈다면 새로 발급하세요. 옛 열쇠로는 더 이상 이 농장에 데이터를 보낼 수 없어요. 대시보드 주소와 기록은 그대로예요.
              열쇠로는 이 사이트의 농장 데이터만 바꿀 수 있어서, 게임 세이브에는 영향이 없어요.
            </p>
            <form className="stack-sm" onSubmit={replace}>
              <label className="field">
                <span className="small">지금 열쇠 <span className="muted">(Mods/ValleyLog/config.json의 IngestToken 값)</span></span>
                <input type="password" value={key} autoComplete="off" spellCheck={false} placeholder="vl_…" onChange={(e) => setKey(e.target.value)} />
              </label>
              <div><button type="submit" className="btn" disabled={working || !key.trim().startsWith('vl_')}>{working ? '발급 중…' : '새로 발급'}</button></div>
            </form>
            <p className="muted small">
              지금 열쇠를 모르거나 거부된다면 <Link to="/feedback" state={{ from: pathname }}>피드백</Link>에 답장받을 이메일과 함께 알려 주세요.
            </p>
          </>
        ) : (
          <>
            <p className="alert warning">새 열쇠는 지금만 볼 수 있어요. 이 화면을 떠나기 전에 모드에 넣거나 복사해 두세요.</p>
            <div className="token-row">
              <code className="code-inline token">{newKey}</code>
              <button type="button" className="btn icon" onClick={copy} aria-label="새 열쇠 복사">
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <p className="small">
              게임을 끄고 <span className="mono">Mods/ValleyLog/config.json</span>의 <strong>IngestToken</strong> 값을 새 열쇠로 바꾸세요. 연결된 세이브는 그대로예요.
            </p>
            <div className="stack-sm">
              <div><button type="button" className="btn" onClick={download}><Download size={16} /> 새 열쇠가 든 모드 받기</button></div>
              <p className="muted small">파일을 고치기 어렵다면 받은 ZIP으로 ValleyLog 폴더를 덮어쓰세요. 이때는 처음 여는 세이브가 연결되니, 이 농장의 세이브를 먼저 여세요.</p>
            </div>
          </>
        )}
        {error && <p className="alert error">{error}</p>}
      </div>
    </details>
  )
}
