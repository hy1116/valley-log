import { Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../api'
import { dropOwnerToken, useOwnerToken } from '../owners'
import { WRITER_LOST } from '../useWriter'

/** 서버의 한도(FarmController.NewName)와 같다. */
const MAX_LENGTH = 30

/**
 * 대시보드 제목인 농장 이름. 주인은 별명을 붙이거나 게임 속 이름으로 되돌릴 수 있다.
 * {@code gameName}은 게임에서 데이터가 오기 전에는 undefined이고, 그때는 고칠 수 없다.
 */
export default function FarmName({ farmId, name, gameName }: { farmId: string; name: string; gameName: string | null | undefined }) {
  const owner = useOwnerToken(farmId)
  const [draft, setDraft] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 바뀐 이름은 서버가 실시간 갱신으로 보내 준다.
  const save = async (next: string | null) => {
    setWorking(true)
    setError(null)
    try {
      await api.renameFarm(farmId, next, owner!)
      setDraft(null)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        dropOwnerToken(farmId)
        setDraft(null)
        setError(WRITER_LOST)
      } else {
        setError('이름을 바꾸지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      }
    } finally {
      setWorking(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = draft!.trim()
    if (next === name) setDraft(null)
    else void save(next && next !== gameName ? next : null)
  }

  return (
    <>
      <div className="farm-name">
        <h1 className="title">{name}</h1>
        {owner && gameName !== undefined && draft == null && (
          <button type="button" className="btn icon" aria-label="농장 이름 바꾸기" title="농장 이름 바꾸기" onClick={() => { setError(null); setDraft(name) }}>
            <Pencil size={14} />
          </button>
        )}
      </div>
      {draft != null && (
        <form className="farm-name-form" onSubmit={submit}>
          <label className="field">
            <span className="small">이 사이트에서 보일 이름</span>
            <input value={draft} maxLength={MAX_LENGTH} placeholder={gameName ?? undefined} autoFocus autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
          </label>
          <div className="farm-name-actions">
            <button type="submit" className="btn primary" disabled={working}>저장</button>
            <button type="button" className="btn" disabled={working} onClick={() => { setDraft(null); setError(null) }}>취소</button>
            {gameName && name !== gameName && <button type="button" className="btn" disabled={working} onClick={() => save(null)}>게임 속 이름으로 되돌리기</button>}
          </div>
          <p className="muted small">농장 주소를 아는 사람과, 내가 쓴 댓글·공략·방명록을 보는 사람에게 보여요. 이미 쓴 글의 이름과 게임 속 이름은 바뀌지 않아요.</p>
        </form>
      )}
      {error && <p className="alert error" role="alert">{error}</p>}
    </>
  )
}
