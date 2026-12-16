import { useState } from 'react'
import { useParams } from 'react-router'
import { dropOwnerToken, useOwnerTokens } from './owners'
import { loadRecentFarms } from './recentFarms'

/** 댓글, 공략, 방명록을 쓰는 농장. */
export interface Writer {
  farmId: string
  token: string
  /** 이 브라우저가 주인인 농장 모두. */
  farms: { id: string; name: string }[]
  choose: (farmId: string) => void
  /** 열쇠가 바뀌어 서버가 토큰을 더는 받지 않을 때. */
  drop: () => void
}

/** 이 브라우저가 주인인 농장. 그런 농장이 없으면 글을 쓸 수 없어서 null이다. */
export function useWriter(): Writer | null {
  // 공략 게시판은 농장 밖에서도 열려서, 그때는 farmId가 없다.
  const { farmId: pageFarm } = useParams()
  const owners = useOwnerTokens()
  const [chosen, setChosen] = useState<string | null>(null)
  const [recent] = useState(loadRecentFarms)
  const ids = Object.keys(owners)
  // 보고 있는 농장의 주인이면 그 농장으로, 친구 농장을 구경하는 중이면 자기 농장으로 쓴다.
  const farmId = [chosen, pageFarm, ids[0]].find((id) => id && owners[id])
  if (!farmId) return null
  return {
    farmId,
    token: owners[farmId],
    farms: ids.map((id) => ({ id, name: recent.find((f) => f.id === id)?.name ?? `내 농장 (${id.slice(0, 8)})` })),
    choose: setChosen,
    drop: () => dropOwnerToken(farmId),
  }
}

export const WRITER_LOST = '농장 열쇠가 바뀌어서 이 브라우저에서는 더 이상 쓸 수 없어요.'
export const WRITER_WITHOUT_DATA = '아직 게임과 연동되지 않은 농장이에요. 연동한 뒤에 쓸 수 있어요.'
