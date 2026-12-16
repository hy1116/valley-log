import type { Catalog, SeasonId } from './api'

const ALL_YEAR: SeasonId[] = ['spring', 'summer', 'fall', 'winter']

/** 계절별로 마을 야외에서 줍는 채집물(해변과 동굴 채집물은 일 년 내내 있어서 넣지 않는다). */
const FORAGE: Record<string, SeasonId[]> = {
  16: ['spring'], 18: ['spring'], 20: ['spring'], 22: ['spring'], 399: ['spring'], 296: ['spring'], 257: ['spring'],
  396: ['summer'], 398: ['summer'], 402: ['summer'], 259: ['summer'], 420: ['summer', 'fall'],
  406: ['fall'], 408: ['fall'], 410: ['fall'], 281: ['fall'], 404: ['spring', 'fall'],
  412: ['winter'], 414: ['winter'], 416: ['winter'], 418: ['winter'], 283: ['winter'],
}

/**
 * 아이템을 얻을 수 있는 계절, 접두사 없는 id별: 작물과 씨앗(야외), 물고기, 계절 채집물.
 * 여기에 없는 아이템은 계절과 관계없다.
 */
export function itemSeasons(catalog: Catalog): Map<string, SeasonId[]> {
  const result = new Map<string, SeasonId[]>(Object.entries(FORAGE))
  for (const crop of catalog.crops) {
    if (crop.seasons.length === 0) continue
    result.set(crop.id, crop.seasons as SeasonId[])
    if (!result.has(crop.harvestId)) result.set(crop.harvestId, crop.seasons as SeasonId[])
  }
  for (const fish of catalog.fish) {
    // 계절이 없는 물고기는 일 년 내내 잡힌다.
    result.set(fish.id, catalog.details.fish[fish.id]?.seasons ?? ALL_YEAR)
  }
  return result
}
