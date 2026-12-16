import { Check, Share2 } from 'lucide-react'
import { useShare } from '../share'

interface Props {
  farmId: string
  farmName: string
}

/** 농장 대시보드 링크를 공유한다. 보기만 할 수 있는 링크이고, 농장에 쓰는 수집 토큰은 절대 넣지 않는다. */
export default function ShareButton({ farmId, farmName }: Props) {
  const { copied, share } = useShare()
  return (
    <button type="button" className="btn share-btn" title="보기 전용 링크예요. 농장 데이터를 바꿀 수는 없어요."
      onClick={() => share(`${farmName} · Valley Log`, `${window.location.origin}/farms/${encodeURIComponent(farmId)}`)}>
      {copied ? <><Check size={14} /> 링크 복사됨</> : <><Share2 size={14} /> 공유</>}
    </button>
  )
}
