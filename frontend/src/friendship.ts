import type { Friendship } from './api'

/** 주민의 일반 하트 한도(연애 가능하면 8, 아니면 10)에 닿으면 호감도를 "완료"로 본다. */
export function isMaxed(f: Friendship) {
  return f.hearts >= f.maxHearts
}

/** 모든 주민에게 받은 하트와 받을 수 있는 하트. 배우자가 한도를 넘긴 하트로 다른 주민의 부족분을 채우지 않는다. */
export function heartTotals(friendships: Friendship[]): [earned: number, total: number] {
  return [
    friendships.reduce((sum, f) => sum + Math.min(f.hearts, f.maxHearts), 0),
    friendships.reduce((sum, f) => sum + f.maxHearts, 0),
  ]
}
