import { useState, type FormEvent } from 'react'
import { ApiError } from '../api'
import { claimFarm } from '../owners'

/** 브라우저가 아직 주인인지 모를 때 쓴다: 주인 확인이 생기기 전에 만든 농장이거나 다른 기기인 경우. */
export default function ClaimOwner({ farmId, summary = '농장 주인인가요?' }: { farmId: string; summary?: string }) {
  const [key, setKey] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function claim(e: FormEvent) {
    e.preventDefault()
    setWorking(true)
    setError(null)
    try {
      await claimFarm(farmId, key.trim())
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401
        ? '이 농장의 열쇠가 아니에요. config.json의 IngestToken 값을 확인해 주세요.'
        : '확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      setWorking(false)
    }
  }

  return (
    <details className="details card">
      <summary>{summary}</summary>
      <form className="stack-sm details-body" onSubmit={claim}>
        <p className="muted small">농장 열쇠로 한 번만 확인하면 이 브라우저에서 목표를 정하고 방명록을 관리할 수 있어요. 열쇠는 브라우저에 저장하지 않아요.</p>
        <label className="field">
          <span className="small">농장 열쇠 <span className="muted">(Mods/ValleyLog/config.json의 IngestToken 값)</span></span>
          <input type="password" value={key} autoComplete="off" spellCheck={false} placeholder="vl_…" onChange={(e) => setKey(e.target.value)} />
        </label>
        <div><button type="submit" className="btn" disabled={working || !key.trim().startsWith('vl_')}>{working ? '확인 중…' : '확인'}</button></div>
        {error && <p className="alert error" role="alert">{error}</p>}
      </form>
    </details>
  )
}
