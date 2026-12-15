import type { Catalog, SeasonId } from './api'

const ALL_YEAR: SeasonId[] = ['spring', 'summer', 'fall', 'winter']

/** Forage found outdoors in the valley, by season (beach and cave forage is there all year, so not listed). */
const FORAGE: Record<string, SeasonId[]> = {
  16: ['spring'], 18: ['spring'], 20: ['spring'], 22: ['spring'], 399: ['spring'], 296: ['spring'], 257: ['spring'],
  396: ['summer'], 398: ['summer'], 402: ['summer'], 259: ['summer'], 420: ['summer', 'fall'],
  406: ['fall'], 408: ['fall'], 410: ['fall'], 281: ['fall'], 404: ['spring', 'fall'],
  412: ['winter'], 414: ['winter'], 416: ['winter'], 418: ['winter'], 283: ['winter'],
}

/**
 * The seasons an item can be had in, by unqualified id: crops and their seeds (outdoors), fish, and seasonal
 * forage. Items missing from the map aren't tied to a season.
 */
export function itemSeasons(catalog: Catalog): Map<string, SeasonId[]> {
  const result = new Map<string, SeasonId[]>(Object.entries(FORAGE))
  for (const crop of catalog.crops) {
    if (crop.seasons.length === 0) continue
    result.set(crop.id, crop.seasons as SeasonId[])
    if (!result.has(crop.harvestId)) result.set(crop.harvestId, crop.seasons as SeasonId[])
  }
  for (const fish of catalog.fish) {
    // A fish with no seasons is caught all year.
    result.set(fish.id, catalog.details.fish[fish.id]?.seasons ?? ALL_YEAR)
  }
  return result
}
