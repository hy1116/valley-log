import type { CreatedFarm } from './api'

/** A farm made in this tab, with its key. */
export interface NewFarm extends CreatedFarm {
  /** Install id of the downloaded package; null if it was not downloaded. */
  installId: string | null
  download: 'done' | 'failed' | 'unavailable'
}

// Kept in memory only: the key is never stored, so it is gone once the page is closed or reloaded.
let newFarm: NewFarm | null = null

export function setNewFarm(farm: NewFarm) {
  newFarm = farm
}

export function getNewFarm(farmId: string): NewFarm | null {
  return newFarm?.farmId === farmId ? newFarm : null
}

/** Drops the key kept for this farm, once it has been replaced. */
export function dropNewFarm(farmId: string) {
  if (newFarm?.farmId === farmId) newFarm = null
}
