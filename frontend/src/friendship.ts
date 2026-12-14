import type { Friendship } from './api'

/** A friendship is "done" once it reaches the villager's normal heart cap (8 for dateable, 10 otherwise). */
export function isMaxed(f: Friendship) {
  return f.hearts >= f.maxHearts
}
