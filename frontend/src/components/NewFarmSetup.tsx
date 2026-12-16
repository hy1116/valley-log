import { Check, Copy, Download } from 'lucide-react'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { downloadMod } from '../modDownload'
import { setNewFarm, type NewFarm } from '../newFarm'

/** Manual setup and importing a save are hidden for now. Manual setup still shows without a mod build: it is the only way then. */
const SHOW_ADVANCED: boolean = false

/** What needs the key of a farm just made in this tab: downloading again, manual setup and importing a save. */
export default function NewFarmSetup({ farm: created }: { farm: NewFarm }) {
  const [farm, setFarm] = useState(created)
  const [working, setWorking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [importState, setImportState] = useState<string | null>(null)
  const configJson = JSON.stringify(
    { ServerUrl: window.location.origin, IngestToken: farm.ingestToken, FarmId: farm.farmId },
    null,
    2,
  )

  function update(next: NewFarm) {
    setNewFarm(next)
    setFarm(next)
  }

  async function download() {
    setWorking(true)
    try {
      update({ ...farm, installId: await downloadMod(farm.ingestToken), download: 'done' })
    } catch {
      update({ ...farm, download: 'failed' })
    } finally {
      setWorking(false)
    }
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
      setImportState('가져왔어요.')
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setImportState(status === 429 ? '너무 많이 올렸어요. 1시간 뒤에 다시 시도해 주세요.'
        : status === 413 ? '파일이 너무 커요. 50MB까지 올릴 수 있어요.'
        : `실패: ${(err as Error).message}`)
    }
  }

  return (
    <section className="card stack" aria-label="모드 받기와 설정">
      {farm.download === 'done' && (
        <p className="alert success" role="status">
          <Check size={16} />
          <span>모드를 받았어요{farm.installId && <> · 설치 ID <strong className="mono">{farm.installId}</strong></>}</span>
        </p>
      )}
      {farm.download === 'failed' && (
        <p className="alert warning" role="alert">농장은 만들었지만 모드를 받지 못했어요. 아래 버튼으로 다시 받아 주세요.</p>
      )}
      {farm.download === 'unavailable' ? (
        <p className="alert warning">
          아직 이 서버에 모드 빌드가 없어서 자동 설정 ZIP을 만들 수 없어요. 아래 고급 설정으로 직접 연동해 주세요.
        </p>
      ) : (
        <>
          <div>
            <button type="button" className={`btn${farm.download === 'failed' ? ' primary' : ''}`} disabled={working} onClick={download}>
              <Download size={16} /> {working ? '준비 중…' : '다시 받기'}
            </button>
          </div>
          <p className="muted small">
            모드 ZIP에는 내 농장 열쇠가 들어 있으니 다른 사람과 공유하지 마세요. 다시 받으면 설치 ID가 새로 바뀌어요.
          </p>
        </>
      )}

      {(SHOW_ADVANCED || farm.download === 'unavailable') && (
        <details className="details" open={farm.download === 'unavailable' || undefined}>
          <summary>고급: 직접 설정하기</summary>
          <div className="stack-sm details-body">
            <p className="muted small">토큰은 이 창을 닫거나 새로고침하면 다시 볼 수 없어요.</p>
            <div className="token-row">
              <code className="code-inline token">{farm.ingestToken}</code>
              <button type="button" className="btn icon" onClick={copy} aria-label="토큰 복사">
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <pre className="code-block">{configJson}</pre>
          </div>
        </details>
      )}

      {SHOW_ADVANCED && (
        <details className="details">
          <summary>기존 진행도 가져오기 (세이브 파일)</summary>
          <div className="stack-sm details-body">
            <input type="file" aria-label="세이브 파일" onChange={(e) => importSave(e.target.files?.[0])} />
            {importState && <p className="muted small" role="status">{importState}</p>}
          </div>
        </details>
      )}
    </section>
  )
}
