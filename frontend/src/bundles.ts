import type { Bundle, Catalog } from './api'

/** The game's Korean room names (Strings/Locations CommunityCenter_AreaName_*). */
export const ROOM_NAMES: Record<string, string> = {
  Pantry: '식료품 저장실',
  'Crafts Room': '공예실',
  'Fish Tank': '어항',
  'Boiler Room': '보일러실',
  'Bulletin Board': '게시판',
  Vault: '금고',
  'Abandoned Joja Mart': '버려진 조자마트',
}

export const QUALITY: Record<number, string> = { 1: '은', 2: '금', 4: '이리듐' }

export function bundleName(catalog: Catalog, bundle: Bundle) {
  return catalog.details.bundles[bundle.name] ?? bundle.displayName
}
