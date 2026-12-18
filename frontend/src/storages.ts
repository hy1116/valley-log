import type { ItemStorage } from './api'

export interface Place {
  /** 사람이 알아볼 이름. 예: "농장 빨간 상자 2", "Hana의 소지품". */
  label: string
  storage: ItemStorage
}

/** 서버가 받은 문자열을 그대로 style에 넣지 않는다. */
function safeColor(color: string | null) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : null
}

/** 상자 색을 말로. 좌표보다 "빨간 상자"가 게임에서 찾기 쉽다. */
export function colorName(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
  if (l > 0.85) return '흰'
  if (l < 0.15) return '검은'
  if (s < 0.2) return '회색'
  const d = max - min
  const h = max === r ? 60 * (((g - b) / d + 6) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)
  if (h < 15 || h >= 340) return '빨간'
  if (h < 45) return l < 0.35 ? '갈색' : '주황'
  if (h < 70) return '노란'
  if (h < 165) return '초록'
  if (h < 200) return '하늘색'
  if (h < 255) return '파란'
  if (h < 315) return '보라'
  return '분홍'
}

function baseLabel({ kind, place, name, color }: ItemStorage) {
  if (kind === 'inventory') return name ? `${name}의 소지품` : '소지품'
  if (kind === 'junimo') return name ?? '주니모 상자'
  if (kind === 'fridge') return [place, name ?? '냉장고'].filter(Boolean).join(' ')
  const safe = safeColor(color)
  return [place, safe && colorName(safe), name ?? '상자'].filter(Boolean).join(' ')
}

/** 이름이 같은 곳은 모드가 보낸 순서(위에서 아래, 왼쪽에서 오른쪽)대로 번호를 붙인다. */
export function places(storages: ItemStorage[]): Place[] {
  const labels = storages.map(baseLabel)
  const total = new Map<string, number>()
  for (const label of labels) total.set(label, (total.get(label) ?? 0) + 1)
  const seen = new Map<string, number>()
  return storages.map((storage, i) => {
    const label = labels[i]
    const n = (seen.get(label) ?? 0) + 1
    seen.set(label, n)
    return { label: total.get(label)! > 1 ? `${label} ${n}` : label, storage }
  })
}
