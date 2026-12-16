import type { CreatedFarm } from './api'

/** 이 탭에서 만든 농장과 그 열쇠. */
export interface NewFarm extends CreatedFarm {
  /** 받은 모드의 설치 ID. 받지 않았으면 null. */
  installId: string | null
  download: 'done' | 'failed' | 'unavailable'
}

// 메모리에만 둔다. 열쇠는 저장하지 않으므로 페이지를 닫거나 새로고침하면 사라진다.
let newFarm: NewFarm | null = null

export function setNewFarm(farm: NewFarm) {
  newFarm = farm
}

export function getNewFarm(farmId: string): NewFarm | null {
  return newFarm?.farmId === farmId ? newFarm : null
}

/** 열쇠를 바꾼 뒤, 이 농장에 대해 갖고 있던 열쇠를 버린다. */
export function dropNewFarm(farmId: string) {
  if (newFarm?.farmId === farmId) newFarm = null
}
