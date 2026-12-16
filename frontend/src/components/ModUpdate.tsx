import { Check, Download } from 'lucide-react'
import { MOD_UPDATE_URL } from '../api'
import { isNewer } from '../modVersion'

interface Props {
  latest: string | null
  installed: string | null
  /** 최신이거나 버전을 몰라도 보여 준다(모드 페이지에서). */
  always?: boolean
}

/** 업데이트에는 config.json이 없어서, 예전 폴더를 지우고 넣으면 농장 연결이 사라진다. 업데이트를 받는 곳마다 보여 준다. */
export function KeepFolder() {
  return (
    <span className="small">
      기존 <span className="mono">ValleyLog</span> 폴더를 <strong>지우지 말고 덮어쓰세요.</strong> 지우면 농장 연결이 끊겨요.
    </span>
  )
}

/**
 * 모드 업데이트 다운로드. config.json이 없어서 설치된 모드 위에 풀어도 농장 연결, 설치 ID, 연결된 세이브가
 * 그대로 남는다. 개인용 모드를 새로 받으면 이것들이 바뀐다.
 * 최신 모드에는 버튼을 보여 주지 않는다. 설치된 버전을 모르면(모드 목록을 공유하지 않으면) 모드 페이지에서
 * 계속 받을 수 있게 한다.
 */
export default function ModUpdate({ latest, installed, always = false }: Props) {
  if (!latest) return null
  const outdated = installed != null && isNewer(latest, installed)
  if (!outdated && !always) return null
  if (installed != null && !outdated) {
    return (
      <p className="muted small mod-current">
        <Check size={14} /> Valley Log 모드 최신 버전({installed})을 쓰고 있어요.
      </p>
    )
  }
  return (
    <div className={`card mod-update${outdated ? ' outdated' : ''}`}>
      <div className="mod-update-text">
        <strong>{outdated ? `Valley Log 모드 ${latest} 업데이트가 있어요` : `Valley Log 모드 최신 버전 ${latest}`}</strong>
        <span className="muted small">
          {installed ? <>설치된 버전 {installed} · </> : <>설치된 버전을 알 수 없어요 · </>}
          게임을 끄고 받은 ZIP을 Mods 폴더에 압축 해제하세요. 덮어쓰면 설정과 연결된 세이브는 그대로 유지돼요.
        </span>
        <KeepFolder />
      </div>
      <a className={`btn${outdated ? ' primary' : ''}`} href={MOD_UPDATE_URL} download>
        <Download size={16} /> 업데이트 받기
      </a>
    </div>
  )
}
