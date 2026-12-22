import { Image, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { ApiError, api, farmPhotoUrl, type FarmPhoto as Photo } from '../api'
import { formatGameDate } from '../format'
import { dropOwnerToken, useOwnerToken } from '../owners'
import { WRITER_LOST } from '../useWriter'

/** 모드가 하루에 한 번 보내는 농장 사진. 개요의 숫자 카드 옆에 작은 카드로 놓이고, 누르면 크게 연다. 끄는 버튼은 크게 연 창에, 켜는 버튼은 카드에 있고 주인에게만 보인다. 사진이 없으면 아무것도 보여 주지 않는다. */
export default function FarmPhoto({ farmId, photo, off }: { farmId: string; photo: Photo | null; off: boolean }) {
  const owner = useOwnerToken(farmId)
  const dialog = useRef<HTMLDialogElement>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 바뀐 상태는 서버가 실시간 갱신으로 보내 준다.
  const setOff = async (next: boolean) => {
    if (next && !window.confirm('지금 사진을 지우고, 앞으로도 사진을 받지 않을까요? 언제든 다시 켤 수 있어요.')) return
    setWorking(true)
    setError(null)
    try {
      await api.setPhotoOff(farmId, next, owner!)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        dropOwnerToken(farmId)
        setError(WRITER_LOST)
      } else {
        setError('요청을 처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      }
    } finally {
      setWorking(false)
    }
  }

  if (!photo && !(off && owner) && !error) return null
  const label = <span className="stat-label"><Image size={14} /> 농장 사진</span>
  const alert = error && <p className="alert error" role="alert">{error}</p>
  if (!photo) {
    return (
      <div className="card stat farm-photo-off">
        {label}
        {off && <span className="muted small">꺼 두었어요. 켜면 게임 속 다음 날부터 다시 보여요.</span>}
        {off && owner && <button type="button" className="btn" disabled={working} onClick={() => setOff(false)}>사진 켜기</button>}
        {alert}
      </div>
    )
  }
  return (
    <>
      <button type="button" className="card farm-photo-card" aria-label="농장 사진 크게 보기" onClick={() => dialog.current?.showModal()}>
        <span className="stat">
          {label}
          <span className="muted small">{formatGameDate(photo.date)}</span>
          <span className="muted small">눌러서 크게 보기</span>
        </span>
        <img className="farm-photo" src={farmPhotoUrl(farmId, photo)} alt="" loading="lazy" />
      </button>
      {/* 사진 바깥의 어두운 곳을 눌러도 닫힌다. */}
      <dialog ref={dialog} className="card card-dialog photo-dialog" aria-label="농장 사진" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div className="stack-sm">
          <div className="card-dialog-head">
            <h2 className="title-sm">{formatGameDate(photo.date)}의 농장</h2>
            <button type="button" className="btn icon" aria-label="닫기" onClick={() => dialog.current?.close()}><X size={16} /></button>
          </div>
          <a href={farmPhotoUrl(farmId, photo)} target="_blank" rel="noopener noreferrer" title="새 창에서 원본 보기">
            <img src={farmPhotoUrl(farmId, photo)} alt={`${formatGameDate(photo.date)}의 농장 전체 모습`} loading="lazy" />
          </a>
          <div className="photo-dialog-foot">
            <p className="muted small">낮에 농장에 있으면 게임 속 하루에 한 번 새로 찍어요. 사진을 누르면 새 창에서 원본을 볼 수 있어요.</p>
            {owner && <button type="button" className="btn" disabled={working} onClick={() => setOff(true)}>사진 끄기</button>}
          </div>
          {alert}
        </div>
      </dialog>
    </>
  )
}
