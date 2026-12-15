import { Download, Nut } from 'lucide-react'
import { MOD_UPDATE_URL, type GoldenWalnuts } from '../api'
import ProgressBar from './ProgressBar'

/** Golden walnuts in the base game. */
export const TOTAL_WALNUTS = 130
/** Found walnuts that open Qi's Walnut Room. */
const QI_ROOM = 100

/** Sources that give a limited number of walnuts, by the key the game counts them under. */
const LIMITED_SOURCES: { key: string; max: number; label: string; hint: string }[] = [
  { key: 'IslandFarming', max: 5, label: '섬 농장 수확', hint: '진저섬 농장에서 작물을 수확할 때 가끔' },
  { key: 'IslandFishing', max: 5, label: '섬 낚시', hint: '진저섬에서 물고기를 낚을 때 가끔' },
  { key: 'MusselStone', max: 5, label: '홍합 바위', hint: '진저섬 서쪽 해변의 홍합 바위를 깰 때' },
  { key: 'VolcanoMining', max: 5, label: '화산 돌 깨기', hint: '화산 던전에서 돌을 깰 때 가끔' },
  { key: 'VolcanoMonsterDrop', max: 5, label: '화산 몬스터', hint: '화산 던전 몬스터를 잡을 때 가끔' },
  { key: 'VolcanoBarrel', max: 5, label: '화산 통·상자', hint: '화산 던전의 통이나 상자를 부술 때 가끔' },
  { key: 'Darts', max: 3, label: '다트', hint: '해적의 만에서 다트 게임에 이길 때' },
  { key: 'TigerSlimeNut', max: 1, label: '호랑이 슬라임', hint: '진저섬 동쪽 정글의 호랑이 슬라임' },
]

export default function WalnutsSection({ walnuts }: { walnuts: GoldenWalnuts | null | undefined }) {
  if (!walnuts) {
    return (
      <div className="card empty-state">
        <span className="icon-box"><Nut size={20} /></span>
        <h2 className="title-sm">황금 호두 정보가 없어요</h2>
        <p className="muted">Valley Log 모드를 최신 버전으로 업데이트하면 표시돼요. 세이브 파일을 다시 올려도 돼요.</p>
        <a className="btn primary" href={MOD_UPDATE_URL} download><Download size={16} /> 모드 업데이트 받기</a>
      </div>
    )
  }
  const found = Math.min(walnuts.found, TOTAL_WALNUTS)
  const known = new Set(LIMITED_SOURCES.map((s) => s.key))
  const others = Object.entries(walnuts.limitedDrops ?? {}).filter(([key]) => !known.has(key))
  return (
    <section className="stack">
      <div className="section-head">
        <div className="section-title">
          <h2 className="title-sm">황금 호두</h2>
          <span className="muted small">{walnuts.found} / {TOTAL_WALNUTS} 찾음 · 농장 공용</span>
        </div>
        <ProgressBar done={found} total={TOTAL_WALNUTS} />
      </div>
      <div className="stat-grid">
        <div className="card stat">
          <span className="stat-label">남은 호두</span>
          <span className="stat-value">{Math.max(0, TOTAL_WALNUTS - walnuts.found)}개</span>
        </div>
        <div className="card stat">
          <span className="stat-label">쓰지 않은 호두</span>
          <span className="stat-value">{walnuts.held}개</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Qi의 호두 방</span>
          <span className="stat-value">{walnuts.found >= QI_ROOM ? '열림' : `${QI_ROOM - walnuts.found}개 더`}</span>
        </div>
      </div>
      <h3 className="group-title">개수가 정해진 곳 <span className="muted">반복해서 얻는 호두</span></h3>
      <div className="goal-grid">
        {LIMITED_SOURCES.map((s) => {
          const got = Math.min(walnuts.limitedDrops?.[s.key] ?? 0, s.max)
          return (
            <div key={s.key} className={`card goal${got >= s.max ? ' done' : ''}`}>
              <div className="bundle-head">
                <span className="bundle-name">{s.label}</span>
                <span className="muted small">{got} / {s.max}</span>
              </div>
              <ProgressBar done={got} total={s.max} />
              <p className="muted small">{s.hint}</p>
            </div>
          )
        })}
        {others.map(([key, count]) => (
          <div key={key} className="card goal">
            <div className="bundle-head">
              <span className="bundle-name mono">{key}</span>
              <span className="muted small">{count}개</span>
            </div>
          </div>
        ))}
      </div>
      <p className="muted small">
        나머지는 정해진 자리(덤불·땅 파기·퍼즐·앵무새 등)에서 한 번씩 얻어요. 레오의 오두막에 있는 앵무새에게 말을 걸면 남은 호두가 있는 곳을 알려줘요.
      </p>
    </section>
  )
}
