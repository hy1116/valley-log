import { formatGameDate, formatGold, percent } from './format'
import type { GameDate } from './api'

export interface FarmCardData {
  farmName: string
  /** 농장에 여러 명이 있을 때만 보여 준다. */
  farmerName: string | null
  date: GameDate
  money: number
  totalMoneyEarned: number
  collections: { label: string; done: number; total: number }[]
}

const SIZE = 1080
const PAD = 80
const FONT = "Pretendard, Inter, system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif"
// 라이트 테마의 색(index.css). 그림은 사이트 밖으로 나가므로 누구에게나 똑같이 보이게 한다.
const FG = '#09090b'
const MUTED = '#71717a'
const TRACK = '#e4e4e7'
const DONE = '#16a34a'

/**
 * 다른 곳에 올릴 수 있게 농장 진행도를 정사각형 그림으로 그린다. 농장 사진이 있으면 그 위에 붙인다.
 * 사이트 이름은 넣고 농장 주소는 넣지 않는다.
 */
export function drawFarmCard(data: FarmCardData, photo: HTMLImageElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  const photoHeight = photo ? Math.round((SIZE * photo.naturalHeight) / photo.naturalWidth) : 0
  canvas.height = SIZE + photoHeight
  const g = canvas.getContext('2d')!
  if (photo) g.drawImage(photo, 0, 0, SIZE, photoHeight)
  g.translate(0, photoHeight)

  const text = (value: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = 'left', maxWidth = Infinity) => {
    g.font = `${weight} ${size}px ${FONT}`
    g.fillStyle = color
    g.textAlign = align
    let shown = value
    while (g.measureText(shown).width > maxWidth && shown.length > 1) {
      // 이모지가 반으로 잘리지 않도록 글자 단위로 자른다.
      shown = `${[...shown.replace(/…$/, '')].slice(0, -1).join('')}…`
    }
    g.fillText(shown, x, y)
  }
  const bar = (x: number, y: number, width: number, height: number, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.roundRect(x, y, width, height, height / 2)
    g.fill()
  }

  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, SIZE, SIZE)

  const inner = SIZE - PAD * 2
  text(data.farmName, PAD, 145, 68, 700, FG, 'left', inner)
  const when = formatGameDate(data.date)
  text(data.farmerName ? `${when} · ${data.farmerName}` : when, PAD, 205, 34, 400, MUTED, 'left', inner)

  const column = (inner - 60) / 2
  const right = PAD + column + 60
  for (const [label, value, x] of [['보유 골드', data.money, PAD], ['총 수익', data.totalMoneyEarned, right]] as const) {
    text(label, x, 300, 28, 400, MUTED)
    text(formatGold(value), x, 356, 48, 700, FG, 'left', column)
  }
  g.fillStyle = TRACK
  g.fillRect(PAD, 410, inner, 2)

  data.collections.slice(0, 8).forEach(({ label, done, total }, i) => {
    const x = i % 2 === 0 ? PAD : right
    const y = 480 + Math.floor(i / 2) * 124
    const complete = total > 0 && done >= total
    // 완료하기 전에는 100%로 표시하지 않는다.
    const share = complete ? 100 : Math.min(99, percent(done, total))
    text(label, x, y, 32, 600, FG)
    text(`${done.toLocaleString('ko-KR')} / ${total.toLocaleString('ko-KR')} · ${share}%`, x + column, y, 28, 400, MUTED, 'right')
    bar(x, y + 22, column, 14, TRACK)
    if (done > 0) bar(x, y + 22, Math.max(14, column * Math.min(1, done / total)), 14, complete ? DONE : FG)
  })

  text('Valley Log', PAD, 1015, 32, 700, FG)
  text(window.location.host, SIZE - PAD, 1015, 28, 400, MUTED, 'right')
  return canvas
}
