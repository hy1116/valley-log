import type { Friendship } from './api'

/** A friendship is "done" once it reaches the villager's normal heart cap (8 for dateable, 10 otherwise). */
export function isMaxed(f: Friendship) {
  return f.hearts >= f.maxHearts
}

/** Hearts earned and possible over all villagers. A spouse's hearts beyond the normal cap do not make up for others. */
export function heartTotals(friendships: Friendship[]): [earned: number, total: number] {
  return [
    friendships.reduce((sum, f) => sum + Math.min(f.hearts, f.maxHearts), 0),
    friendships.reduce((sum, f) => sum + f.maxHearts, 0),
  ]
}
