import { Archive, BookOpen, CalendarDays, ChartLine, CookingPot, Fish, Hammer, Heart, House, Landmark, LayoutDashboard, Nut, Package, Puzzle, ScrollText, Sparkles, StickyNote, Store, Swords, Target, Trophy, Truck, Users, Wheat, type LucideIcon } from 'lucide-react'

export type Section = 'overview' | 'goals' | 'quests' | 'calendar' | 'growth' | 'compare' | 'storage' | 'farming' | 'fish' | 'cooking' | 'crafting' | 'shipping' | 'museum' | 'bundles' | 'walnuts' | 'buildings' | 'prices' | 'guides' | 'friends' | 'monsters' | 'achievements' | 'powers' | 'notes' | 'mods'

/** beta: 실제 게임에서 아직 확인하지 않았다(모드 1.5.0이나 생성한 게임 데이터가 필요). hidden: 아직 공개하지 않아서 메뉴에도 없고 주소로도 열리지 않는다. */
interface SectionInfo { id: Section; label: string; icon: LucideIcon; path: string; beta?: boolean; hidden?: boolean }

const ALL_GROUPS: { title?: string; sections: SectionInfo[] }[] = [
  {
    sections: [
      { id: 'overview', label: '개요', icon: LayoutDashboard, path: '' },
      { id: 'goals', label: '목표', icon: Target, path: '/goals' },
      { id: 'quests', label: '퀘스트', icon: ScrollText, path: '/quests' },
      { id: 'calendar', label: '캘린더', icon: CalendarDays, path: '/calendar' },
      { id: 'growth', label: '성장', icon: ChartLine, path: '/growth', beta: true },
      { id: 'compare', label: '친구와 비교', icon: Users, path: '/compare', hidden: true },
    ],
  },
  {
    title: '진행도',
    sections: [
      { id: 'fish', label: '물고기', icon: Fish, path: '/fish' },
      { id: 'cooking', label: '요리', icon: CookingPot, path: '/cooking' },
      { id: 'crafting', label: '제작', icon: Hammer, path: '/crafting' },
      { id: 'shipping', label: '출하', icon: Truck, path: '/shipping' },
      { id: 'museum', label: '박물관', icon: Landmark, path: '/museum' },
      { id: 'bundles', label: '마을회관', icon: Package, path: '/bundles' },
      { id: 'walnuts', label: '황금 호두', icon: Nut, path: '/walnuts', beta: true },
      { id: 'monsters', label: '몬스터', icon: Swords, path: '/monsters' },
      { id: 'friends', label: '호감도', icon: Heart, path: '/friends' },
    ],
  },
  {
    title: '농장',
    sections: [
      { id: 'storage', label: '보관함', icon: Archive, path: '/storage' },
      { id: 'farming', label: '농사', icon: Wheat, path: '/farming', beta: true },
      { id: 'buildings', label: '건축·도구', icon: House, path: '/buildings', beta: true },
    ],
  },
  {
    title: '기록',
    sections: [
      { id: 'achievements', label: '업적', icon: Trophy, path: '/achievements' },
      { id: 'powers', label: '특별 아이템·능력', icon: Sparkles, path: '/powers' },
      { id: 'notes', label: '비밀 쪽지', icon: StickyNote, path: '/notes' },
    ],
  },
  {
    title: '도구',
    sections: [
      { id: 'prices', label: '가격', icon: Store, path: '/prices', beta: true },
      { id: 'guides', label: '공략', icon: BookOpen, path: '/guides' },
      { id: 'mods', label: '모드', icon: Puzzle, path: '/mods' },
    ],
  },
]

/** 주인이 비공개로 돌릴 수 있는 탭. 서버의 PrivateSections와 같다. */
export const PRIVATE_SECTIONS: Section[] = ['goals', 'storage', 'mods']

/** 사이드바에 묶인 그대로의 농장 페이지 탭. 홈에서도 나열한다. */
export const SECTION_GROUPS = ALL_GROUPS.map((g) => ({ ...g, sections: g.sections.filter((s) => !s.hidden) }))
export const SECTIONS = SECTION_GROUPS.flatMap((g) => g.sections)
