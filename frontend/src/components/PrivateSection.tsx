import { Lock } from 'lucide-react'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { dropOwnerToken } from '../owners'
import { PRIVATE_SECTIONS, type Section } from '../sections'
import { WRITER_LOST } from '../useWriter'

/** 주인이 비공개로 돌린 탭을 다른 사람이 열었을 때. 서버도 이 탭의 데이터를 보내지 않는다. */
export function PrivateNotice() {
  return (
    <div className="card empty-state">
      <span className="icon-box"><Lock size={20} /></span>
      <h2 className="title-sm">농장 주인만 볼 수 있어요</h2>
      <p className="muted">농장 주인이 이 탭을 비공개로 해 두었어요.</p>
    </div>
  )
}

interface ToggleProps {
  farmId: string
  section: Section
  privateSections: string[]
  ownerToken: string
}

/** 주인에게만 보이는, 이 탭을 비공개로 돌리거나 다시 공개하는 줄. */
export function PrivateToggle({ farmId, section, privateSections, ownerToken }: ToggleProps) {
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!PRIVATE_SECTIONS.includes(section)) return null
  const isPrivate = privateSections.includes(section)

  // 바뀐 상태는 서버가 실시간 갱신으로 보내 준다.
  const toggle = async () => {
    const next = isPrivate ? privateSections.filter((s) => s !== section) : [...privateSections, section]
    setWorking(true)
    setError(null)
    try {
      await api.setPrivateSections(farmId, next, ownerToken)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        dropOwnerToken(farmId)
        setError(WRITER_LOST)
      } else {
        setError('바꾸지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      }
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="stack-sm">
      <div className="private-toggle">
        <span className="muted small">
          {isPrivate
            ? <><Lock size={14} className="inline-icon" />이 탭은 나만 볼 수 있어요. 농장 주소를 아는 다른 사람에게는 보이지 않아요.</>
            : '이 탭은 농장 주소를 아는 사람이면 누구나 볼 수 있어요.'}
        </span>
        <button type="button" className="btn" disabled={working} onClick={toggle}>{isPrivate ? '다시 공개하기' : '나만 보기'}</button>
      </div>
      {error && <p className="alert error" role="alert">{error}</p>}
    </div>
  )
}
