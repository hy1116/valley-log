import type { Catalog, SaveProgress, SeasonId } from './api'
import { DAYS_PER_SEASON, LOCATION_NAMES } from './crops'
import { FESTIVALS } from './missions'

export type CalendarKind = 'festival' | 'birthday' | 'cart' | 'bookseller' | 'harvest'

export interface CalendarEvent {
  kind: CalendarKind
  label: string
  detail?: string
  /** 생일인 주민의 내부 이름. */
  villagerId?: string
}

/** 게임의 한 주는 월요일부터다. 1일이 월요일. */
export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']

/** 여행 상인은 금요일과 일요일에 온다. */
const isCartDay = (day: number) => day % 7 === 5 || day % 7 === 0

/**
 * 한 계절의 날짜별 일정(1일부터 28일, 배열의 0번은 1일). 심은 작물의 수확일은 지금 계절에만 넣는다.
 * 물을 매일 준다고 보고 센다.
 */
export function seasonEvents(catalog: Catalog, progress: SaveProgress, season: SeasonId): CalendarEvent[][] {
  const days: CalendarEvent[][] = Array.from({ length: DAYS_PER_SEASON }, () => [])
  for (const f of FESTIVALS.filter((f) => f.season === season)) {
    for (let d = f.from; d <= f.to; d++) days[d - 1].push({ kind: 'festival', label: f.name, detail: f.place })
  }
  for (const v of catalog.villagers) {
    const b = catalog.details.villagers[v.id]?.birthday
    if (b?.season === season) {
      days[b.day - 1].push({ kind: 'birthday', label: `${catalog.details.villagers[v.id]?.nameKo ?? v.id} 생일`, villagerId: v.id })
    }
  }
  for (let d = 1; d <= DAYS_PER_SEASON; d++) {
    // 겨울 야시장에는 축제 안에 따로 상인이 있다.
    if (isCartDay(d)) days[d - 1].push({ kind: 'cart', label: '여행 상인', detail: '잉걸불 수액 숲 위쪽, 오전 6시~오후 8시' })
  }
  // 서적상이 오는 날은 게임이 세이브와 연도마다 정해서, 모드가 보내 준 이번 계절 것만 안다.
  if (progress.date.season === season) {
    for (const d of progress.booksellerDays ?? []) {
      if (d >= 1 && d <= DAYS_PER_SEASON) days[d - 1].push({ kind: 'bookseller', label: '서적상', detail: '마을에 와서 책을 팔아요' })
    }
    for (const planted of progress.crops ?? []) {
      if (planted.dead || planted.daysToHarvest == null) continue
      const known = catalog.crops.find((c) => c.id === planted.seedId)
      const name = catalog.details.crops?.[planted.seedId]?.nameKo ?? planted.name
        ?? (planted.harvestId ? catalog.details.items?.[planted.harvestId] : undefined) ?? planted.seedId
      const place = planted.location === 'Farm' ? '' : `${LOCATION_NAMES[planted.location] ?? planted.location} · `
      const regrow = planted.regrowDays ?? known?.regrowDays ?? 0
      for (let d = progress.date.day + planted.daysToHarvest; d <= DAYS_PER_SEASON; d += regrow) {
        days[d - 1].push({ kind: 'harvest', label: `${name} 수확`, detail: `${place}${planted.tiles}칸` })
        if (regrow <= 0) break
      }
    }
  }
  const order: CalendarKind[] = ['festival', 'birthday', 'harvest', 'bookseller', 'cart']
  return days.map((events) => events.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)))
}
