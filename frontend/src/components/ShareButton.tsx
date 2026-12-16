import { Check, Share2 } from 'lucide-react'
import { useShare } from '../share'

interface Props {
  farmId: string
  farmName: string
}

/** Shares the farm dashboard link. It only allows viewing; the ingest token that writes to the farm is never in it. */
export default function ShareButton({ farmId, farmName }: Props) {
  const { copied, share } = useShare()
  return (
    <button type="button" className="btn share-btn" title="보기 전용 링크예요. 농장 데이터를 바꿀 수는 없어요."
      onClick={() => share(`${farmName} · Valley Log`, `${window.location.origin}/farms/${encodeURIComponent(farmId)}`)}>
      {copied ? <><Check size={14} /> 링크 복사됨</> : <><Share2 size={14} /> 공유</>}
    </button>
  )
}
