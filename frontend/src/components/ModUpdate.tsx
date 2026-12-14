import { Download } from 'lucide-react'
import { MOD_UPDATE_URL } from '../api'
import { isNewer } from '../modVersion'

interface Props {
  latest: string | null
  installed: string | null
  /** Show even when up to date or unknown (on the mods page). */
  always?: boolean
}

/**
 * Download of the mod update. It has no config.json, so extracting it over the installed mod keeps
 * the farm link, install id and linked save; a new personalized download would replace them.
 */
export default function ModUpdate({ latest, installed, always = false }: Props) {
  if (!latest) return null
  const outdated = installed != null && isNewer(latest, installed)
  if (!outdated && !always) return null
  return (
    <div className={`card mod-update${outdated ? ' outdated' : ''}`}>
      <div className="mod-update-text">
        <strong>
          {outdated
            ? `Valley Log 모드 ${latest} 업데이트가 있어요`
            : installed === latest ? `Valley Log 모드 최신 버전(${latest})이에요` : `Valley Log 모드 최신 버전 ${latest}`}
        </strong>
        <span className="muted small">
          {installed && <>설치된 버전 {installed} · </>}
          게임을 끄고 받은 ZIP을 Mods 폴더에 압축 해제해 기존 <span className="mono">ValleyLog</span> 폴더에 덮어쓰세요.
          설정·설치 ID·연결된 세이브는 그대로 유지돼요.
        </span>
      </div>
      <a className={`btn${outdated ? ' primary' : ''}`} href={MOD_UPDATE_URL} download>
        <Download size={16} /> 업데이트 받기
      </a>
    </div>
  )
}
