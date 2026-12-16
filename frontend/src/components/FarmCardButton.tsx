import { Download, Image, Share2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { drawFarmCard, type FarmCardData } from '../farmCard'

const FILE_NAME = 'valley-log.png'

/** 사진을 불러오지 못하면 사진 없이 만들도록 null을 돌려준다. */
async function loadPhoto(url: string) {
  const photo = new window.Image()
  photo.src = url
  try {
    await photo.decode()
    return photo
  } catch {
    return null
  }
}

/** 농장 진행도를 그림으로 저장한다. 브라우저에서 만들고 서버에는 아무것도 보내지 않는다. */
export default function FarmCardButton({ data, photoUrl }: { data: FarmCardData; photoUrl: string | null }) {
  const [withPhoto, setWithPhoto] = useState(true)
  const [card, setCard] = useState<{ url: string; file: File } | null>(null)

  async function draw(includePhoto: boolean) {
    const canvas = drawFarmCard(data, includePhoto && photoUrl ? await loadPhoto(photoUrl) : null)
    canvas.toBlob((blob) => {
      // 사이트의 Content-Security-Policy가 blob: 그림을 막아서 data: 주소를 쓴다.
      if (blob) setCard({ url: canvas.toDataURL('image/png'), file: new File([blob], FILE_NAME, { type: 'image/png' }) })
    }, 'image/png')
  }

  return (
    <>
      <button type="button" className="btn share-btn" onClick={() => draw(withPhoto)}><Image size={14} /> 이미지로 저장</button>
      {card && <CardDialog url={card.url} file={card.file} onClose={() => setCard(null)}
        withPhoto={photoUrl ? withPhoto : null} onWithPhoto={(include) => {
          setWithPhoto(include)
          void draw(include)
        }} />}
    </>
  )
}

interface CardDialogProps {
  url: string
  file: File
  onClose: () => void
  /** 농장 사진을 넣었는지. 사진이 없으면 null. */
  withPhoto: boolean | null
  onWithPhoto: (include: boolean) => void
}

function CardDialog({ url, file, onClose, withPhoto, onWithPhoto }: CardDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [canShare] = useState(() => window.matchMedia('(pointer: coarse)').matches && (navigator.canShare?.({ files: [file] }) ?? false))
  useEffect(() => { dialog.current?.showModal() }, [])

  async function share() {
    try {
      await navigator.share({ files: [file] })
    } catch {
      // 공유 창을 닫았거나 실패했다. 그래도 그림은 저장할 수 있다.
    }
  }

  return (
    <dialog ref={dialog} className="card card-dialog" aria-label="농장 현황 이미지" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }}>
      <div className="stack">
        <div className="card-dialog-head">
          <h2 className="title-sm">농장 현황 이미지</h2>
          <button type="button" className="btn icon" aria-label="닫기" onClick={() => dialog.current?.close()}><X size={16} /></button>
        </div>
        <img src={url} alt="농장 이름, 게임 날짜, 골드와 달성률을 모은 이미지" />
        {withPhoto != null && (
          <label className="check">
            <input type="checkbox" checked={withPhoto} onChange={(e) => onWithPhoto(e.target.checked)} /> 농장 사진 넣기
          </label>
        )}
        <div className="row">
          {canShare && <button type="button" className="btn primary" onClick={share}><Share2 size={16} /> 공유·저장</button>}
          <a className={`btn${canShare ? '' : ' primary'}`} href={url} download={FILE_NAME}><Download size={16} /> 내려받기</a>
        </div>
        <p className="muted small">내려받기가 안 되면 이미지를 길게 누르거나 우클릭해서 저장하세요. 농장 주소는 이미지에 들어가지 않아요.</p>
      </div>
    </dialog>
  )
}
