import type { GoldenWalnuts } from './api'

/** 기본 게임의 황금 호두 수. */
export const TOTAL_WALNUTS = 130

export interface WalnutSpot {
  /** 게임이 기록하는 키. 자리 이름 끝의 숫자는 지도의 칸이다. */
  key: string
  label: string
  hint: string
  count: number
  /** 개수로 세는 곳(limitedDrops). 나머지는 한 번에 다 얻는 자리(collected)다. */
  limited?: boolean
}

const spot = (key: string, label: string, hint: string, count = 1): WalnutSpot => ({ key, label, hint, count })
const limited = (key: string, count: number, label: string, hint: string): WalnutSpot => ({ key, label, hint, count, limited: true })

/**
 * 호두 130개가 있는 곳. 게임에서 레오의 앵무새가 남은 호두를 세는 코드(IslandHut.ShowNutHint)의 키와 개수를 그대로 쓴다.
 * 위치 설명은 게임의 지도를 보고 손으로 적었다.
 */
export const WALNUT_AREAS: { title: string; spots: WalnutSpot[] }[] = [
  {
    title: '섬 북쪽',
    spots: [
      spot('Buried_IslandNorth_57_79', '풀밭 속 모래 동그라미', '북쪽에 들어서서 오른쪽, 풀로 둘러싸인 모래에 조약돌이 동그랗게 놓인 곳의 가운데를 괭이로 파요.'),
      spot('Buried_IslandNorth_42_77', '꽃 네 송이 가운데', '북쪽에 들어서면 바로 위에 있는 넓은 풀밭에서, 마름모로 핀 꽃 네 송이의 가운데를 괭이로 파요.'),
      spot('Buried_IslandNorth_26_81', '왼쪽 구석 조약돌', '북쪽에 들어서서 왼쪽 끝, 덤불 바로 위 조약돌로 둘러싸인 곳을 괭이로 파요.'),
      spot('Buried_IslandNorth_62_54', '오른쪽 절벽 앞 모래', '달팽이 교수의 천막에서 오른쪽 아래로 가면 나오는 절벽 앞에서, 주변보다 조금 밝은 모래를 괭이로 파요.'),
      spot('Buried_IslandNorth_54_21', '화산 입구 오른쪽', '화산 입구의 오른쪽, 돌과 풀이 동그랗게 놓인 곳의 가운데를 괭이로 파요.'),
      spot('Buried_IslandNorth_19_13', '화산 왼쪽 끝', '화산 입구에서 왼쪽 위로 끝까지 올라가, 조약돌이 동그랗게 놓인 곳의 가운데를 괭이로 파요.'),
      spot('Buried_IslandNorth_19_39', '발굴 현장 계단 위', '발굴 현장의 계단 위에서, 조약돌이 동그랗게 놓인 곳의 가운데를 괭이로 파요. 앵무새에게 다리를 고쳐 달라고 해야 갈 수 있어요.'),
      spot('Bush_IslandNorth_4_42', '발굴 현장 왼쪽 절벽 위 덤불', '발굴 현장의 강 왼쪽, 뼈가 박힌 절벽 위 왼쪽 끝에 있는 덤불을 흔들어요.'),
      spot('Bush_IslandNorth_45_38', '천막 위쪽 덤불', '달팽이 교수의 천막 바로 위 언덕에 있는 덤불 두 개 중 왼쪽 것을 흔들어요.'),
      spot('Bush_IslandNorth_47_40', '천막 위쪽 덤불 하나 더', '달팽이 교수의 천막 바로 위 언덕에 있는 덤불 두 개 중 오른쪽 아래 것을 흔들어요.'),
      spot('Bush_IslandNorth_56_27', '화산 오른쪽 아래 덤불', '화산 입구에서 오른쪽 아래, 풀밭 가장자리의 덤불을 흔들어요.'),
      spot('Bush_IslandNorth_20_26', '화산 왼쪽 숲속 덤불', '화산 왼쪽 아래의 어두운 숲 안에 숨은 작은 빈터의 덤불을 흔들어요.'),
      spot('Bush_IslandNorth_9_84', '왼쪽 아래 숲속 덤불', '섬 북쪽의 왼쪽 아래 구석, 숲 안에 숨은 빈터의 덤불을 흔들어요.'),
      spot('TreeNutShot', '화산 옆 야자나무', '화산 오른쪽 위 벼랑의 야자나무에 달린 호두를 새총으로 쏘아 떨어뜨려요.'),
      limited('Island_N_BuriedTreasureNut', 1, '일지 조각 10번의 보물', '일지 조각 10번을 읽은 뒤 그림 속 자리를 괭이로 파요. 화산 입구에서 왼쪽 아래, 야자나무 옆이에요.'),
    ],
  },
  {
    title: '달팽이 교수의 연구소',
    spots: [
      spot('IslandCenterSkeletonRestored', '큰 동물 화석', '화석화된 두개골·척추·꼬리·늑골 하나씩과 다리 두 개를 기증해요. 교수는 발굴 현장의 막힌 동굴을 폭탄으로 열어 구해요.', 6),
      spot('IslandSnakeRestored', '뱀 화석', '뱀 두개골 하나와 뱀 척추 두 개를 기증해요.', 3),
      spot('IslandBatRestored', '미이라화된 박쥐', '화산 던전에서 돌을 깨다 보면 나오는 박쥐 화석을 기증해요.'),
      spot('IslandFrogRestored', '미이라화된 개구리', '진저섬의 잡초를 베다 보면 나오는 개구리 화석을 기증해요.'),
      spot('IslandLeftPlantRestored', '보라색 꽃 세기', '연구소의 섬 측량에 보라색 꽃의 수를 보고해요. 정답은 22송이예요.'),
      spot('IslandRightPlantRestored', '보라색 불가사리 세기', '섬 측량에 보라색 불가사리의 수를 보고해요. 정답은 18마리예요.'),
    ],
  },
  {
    title: '섬 서쪽',
    spots: [
      spot('Buried_IslandWest_21_81', '왼쪽 아래 바닷가', '해변의 왼쪽 아래 물가에서, 움푹한 자국 네 개의 가운데를 괭이로 파요.'),
      spot('Buried_IslandWest_30_75', '웅덩이 사이 X 표시', '해변의 바위 웅덩이 두 개 사이, 모래에 X가 그려진 곳을 괭이로 파요.'),
      spot('Buried_IslandWest_43_74', '웅덩이 오른쪽 불가사리', '해변의 바위 웅덩이 오른쪽에서, 마름모로 놓인 불가사리 네 마리의 가운데를 괭이로 파요.'),
      spot('Buried_IslandWest_62_76', '나무 잔해 아래 불가사리', '강 오른쪽 해변의 나무 잔해 아래에서, 파란 불가사리 세 마리의 가운데를 괭이로 파요.'),
      spot('Buried_IslandWest_39_24', '언덕 풀밭의 꽃 고리', '강 왼쪽 계단을 올라가면 있는 풀밭에서, 네모나게 핀 꽃의 가운데를 괭이로 파요.'),
      spot('Buried_IslandWest_88_14', '오른쪽 위 풀밭의 흰 꽃', '농가 위쪽, 강 오른쪽의 맨 위 풀밭 끝에서 마름모로 핀 흰 꽃의 가운데를 괭이로 파요.'),
      spot('Bush_IslandWest_104_3', '오른쪽 위 숲길 끝 덤불', '흰 꽃이 핀 풀밭의 오른쪽 숲에 숨은 길을 끝까지 따라가면 있는 덤불을 흔들어요.'),
      spot('Bush_IslandWest_75_29', '농가 위 언덕 덤불', '섬 농가 바로 위 언덕의 왼쪽에 있는 덤불을 흔들어요.'),
      spot('Bush_IslandWest_64_30', '강가 야자나무 옆 덤불', '강 왼쪽 절벽 위, 큰 나무와 강 사이에 있는 덤불을 흔들어요.'),
      spot('Bush_IslandWest_54_18', '언덕 숲속 덤불', '강 왼쪽 언덕 위의 작은 숲 안에 숨은 덤불을 흔들어요.'),
      spot('Bush_IslandWest_31_24', '절벽 아래 덤불', '강 왼쪽 언덕 풀밭에서, 꽃 고리의 왼쪽 절벽 바로 아래에 있는 덤불을 흔들어요.'),
      spot('Bush_IslandWest_25_30', '언덕 왼쪽 끝 덤불', '치의 호두 방 문에서 오른쪽 아래, 언덕과 해변이 만나는 절벽 옆의 덤불을 흔들어요.'),
      spot('Bush_IslandWest_15_3', '왼쪽 위 모퉁이 덤불', '섬 서쪽의 맨 위 왼쪽 모퉁이에 있는 덤불을 흔들어요.'),
      spot('Bush_IslandWest_38_56', '연못 옆 덤불', '풀밭 가운데 연못의 왼쪽 아래에 있는 덤불을 흔들어요.'),
      spot('Bush_CaptainRoom_2_4', '난파선 안', '남쪽 바닷가의 난파선 안에 들어가 덤불을 흔들어요.'),
      spot('IslandWestCavePuzzle', '수정 동굴', '강 위쪽 동굴에서 수정이 울리는 순서를 기억했다가 똑같이 쳐요. 점점 길어져요.', 3),
      spot('SandDuggy', '모래 두더지', '해변 아래쪽에 있는 구멍 네 개 중 세 개를 막고, 남은 구멍으로 나오는 두더지를 도구로 때려요.'),
      limited('TigerSlimeNut', 1, '호랑이 슬라임', '섬 서쪽에 나타나는 줄무늬 호랑이 슬라임을 잡으면 떨어뜨려요.'),
      limited('MusselStone', 5, '홍합 바위', '해변에 생기는 홍합 바위를 곡괭이로 깰 때 가끔 나와요.'),
      limited('IslandFarming', 5, '섬 농장 수확', '섬 농장에서 작물을 수확할 때 가끔 나와요.'),
      spot('IslandGourmand1', '개구리 미식가: 멜론', '섬 농장에 다 자란 멜론을 두고, 농장 위쪽 동굴의 큰 개구리에게 말을 걸어요.', 5),
      spot('IslandGourmand2', '개구리 미식가: 밀', '멜론 다음이에요. 다 자란 밀을 농장에 둔 채로 개구리에게 말을 걸어요.', 5),
      spot('IslandGourmand3', '개구리 미식가: 마늘', '밀 다음이에요. 다 자란 마늘을 농장에 둔 채로 개구리에게 말을 걸어요.', 5),
      limited('Birdie', 5, '해적의 부인', '해변 왼쪽 오두막에 사는 버디의 부탁을 들어줘요. 받은 물건을 마을 사람들과 차례로 바꿔, 해적의 로켓 목걸이를 가져다주면 돼요.'),
      limited('Island_W_BuriedTreasureNut', 1, '일지 조각 4번의 보물', '일지 조각 4번을 읽은 뒤 그림 속 자리를 괭이로 파요. 해변 왼쪽의 야자나무 무리 사이예요.'),
      limited('Island_W_BuriedTreasureNut2', 1, '일지 조각 6번의 보물', '일지 조각 6번을 읽은 뒤 그림 속 자리를 괭이로 파요. 남쪽 해변의 오른쪽 끝, 절벽 바로 아래예요.'),
    ],
  },
  {
    title: '섬 동쪽',
    spots: [
      spot('TreeNut', '레오의 오두막 나무', '레오의 오두막 안 나무에 불룩 튀어나온 곳을 도끼나 곡괭이로 쳐요.'),
      spot('BananaShrine', '바나나 제단', '레오의 오두막으로 가는 계단 왼쪽의 제단에 바나나를 올려요.', 3),
      spot('Bush_IslandEast_17_37', '정글 가운데 덤불', '레오의 오두막 아래, 정글 한가운데의 왼쪽에 있는 덤불을 흔들어요.'),
      spot('IslandShrinePuzzle', '보석 새 사당', '정글 오른쪽의 숨은 길로 사당에 가요. 비 오는 날 섬의 동서남북에 앉는 새가 떨어뜨린 보석을 같은 방향의 받침대에 올려요.', 5),
      spot('Bush_IslandShrine_23_34', '사당 아래 덤불', '보석 새 사당의 아래쪽 숲에 가려진 덤불을 흔들어요.'),
    ],
  },
  {
    title: '섬 남쪽과 해적의 만',
    spots: [
      spot('Bush_IslandSouth_31_5', '선착장 위쪽 절벽 덤불', '배에서 내린 해변의 오른쪽 위, 절벽 위에 있는 덤불을 흔들어요. 섬 북쪽에서 내려와요.'),
      spot('StardropPool', '별 모양 웅덩이', '섬 남동쪽 해변에 있는 별 모양 웅덩이에서 낚시해요.'),
      spot('Buried_IslandSouthEast_25_17', '별 웅덩이 옆 불가사리', '섬 남동쪽 해변에서, 마름모로 놓인 노란 불가사리 네 마리의 가운데를 괭이로 파요.'),
      spot('Mermaid', '인어의 노래', '비 오는 날 섬 남동쪽에 나타나는 인어 앞에서, 플루트 블록 5개를 일지 조각 9번의 힌트에 맞는 음으로 차례로 울려요.', 5),
      spot('Buried_IslandSouthEastCave_36_26', '해적의 만 나무통 사이', '해적의 만 오른쪽 끝, 나무통 사이의 땅을 괭이로 파요.'),
      limited('Darts', 3, '해적의 다트', '해적이 모이는 밤에 해적의 만에서 다트 게임을 이겨요.'),
    ],
  },
  {
    title: '화산',
    spots: [
      spot('Bush_IslandNorth_13_33', '용암 강 옆문 밖 덤불', '화산 첫 층에서 왼쪽 문으로 나가면 나오는 절벽 길의 덤불을 흔들어요.'),
      spot('Bush_IslandNorth_5_30', '절벽 길 왼쪽 덤불', '화산 첫 층에서 왼쪽 문으로 나가, 절벽 길을 왼쪽으로 끝까지 가면 있는 덤불을 흔들어요.'),
      spot('Bush_Caldera_28_36', '꼭대기 오른쪽 덤불', '화산 꼭대기에 올라가면 나오는 입구의 오른쪽 덤불을 흔들어요.'),
      spot('Bush_Caldera_9_34', '꼭대기 왼쪽 덤불', '화산 꼭대기의 왼쪽 아래 구석에 있는 덤불을 흔들어요.'),
      limited('VolcanoNormalChest', 1, '화산 보물 상자', '화산 던전에 놓인 보통 보물 상자를 열어요.'),
      limited('VolcanoRareChest', 1, '화산 희귀 보물 상자', '화산 던전에서 가끔 보이는 희귀한 보물 상자를 열어요.'),
      limited('VolcanoBarrel', 5, '화산 통', '화산 던전의 통을 부술 때 가끔 나와요.'),
      limited('VolcanoMining', 5, '화산 돌 깨기', '화산 던전에서 돌을 깰 때 가끔 나와요.'),
      limited('VolcanoMonsterDrop', 5, '화산 몬스터', '화산 던전의 몬스터를 잡을 때 가끔 떨어뜨려요.'),
    ],
  },
  {
    title: '섬 어디서나',
    spots: [
      limited('IslandFishing', 5, '섬 낚시', '진저섬에서 낚시할 때 가끔 낚여요.'),
      spot('GoldenCoconut', '황금 코코넛', '황금 코코넛을 대장간에서 처음 깨면 나와요.'),
    ],
  },
]

/** 이 자리에서 찾은 호두 수. 오래된 모드라서 모르면 null. */
export function foundAt(spot: WalnutSpot, walnuts: GoldenWalnuts): number | null {
  // 황금 앵무새에게 남은 호두를 맡기면 게임이 자리마다 기록하지 않기도 한다.
  if (walnuts.found >= TOTAL_WALNUTS) return spot.count
  if (spot.limited) return Math.min(walnuts.limitedDrops?.[spot.key] ?? 0, spot.count)
  if (!walnuts.collected) return null
  return walnuts.collected.includes(spot.key) ? spot.count : 0
}
