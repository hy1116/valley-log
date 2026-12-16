import { Check, Monitor } from 'lucide-react'
import { useShare } from '../share'

/** On phones: sends the start page's address on, to open it on the PC that has the game. */
export default function SendToPc() {
  const { copied, share } = useShare()
  return (
    <div className="stack-sm">
      <button type="button" className="btn primary" onClick={() => share('Valley Log 모드 받기', `${window.location.origin}/`)}>
        {copied ? <><Check size={16} /> 링크 복사됨</> : <><Monitor size={16} /> 내 PC로 링크 보내기</>}
      </button>
      <p className="muted small">
        {copied ? '카카오톡 “나와의 채팅”이나 메일에 붙여 넣고 PC에서 여세요.' : <>카카오톡 “나와의 채팅”이나 메일로 보내 두거나, PC 브라우저에 <strong className="mono">{window.location.host}</strong> 을 입력하세요.</>}
      </p>
    </div>
  )
}
