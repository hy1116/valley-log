import { useEffect, useState } from 'react'
import { ApiError, api, type Goal } from './api'
import { dropOwnerToken, useOwnerToken } from './owners'

export interface Goals {
  /** 모든 농부의 목표, 정한 순서. 불러오기 전이거나 실패하면 null. */
  all: Goal[] | null
  /** 이 브라우저에서 목표를 바꿀 수 있는지. */
  owner: boolean
  working: boolean
  error: string | null
  /** target: 숫자 목표가 도달할 숫자. 같은 것을 세는 숫자 목표가 있으면 그 숫자를 바꾼다. */
  add: (farmerId: number, section: string, itemId: string, target?: number) => void
  /** 직접 적는 목표. 성공하면 true. */
  addCustom: (farmerId: number, title: string) => Promise<boolean>
  /** 직접 적은 목표를 체크하거나 푼다. */
  setDone: (id: string, done: boolean) => void
  remove: (id: string) => void
}

/** 농장의 목표. `version`이 바뀌면(새 데이터가 오면) 서버가 달성을 기록했을 수 있으니 다시 불러온다. */
export function useGoals(farmId: string, version: string | null | undefined): Goals {
  const owner = useOwnerToken(farmId)
  const [all, setAll] = useState<Goal[] | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    api.getGoals(farmId, owner).then((goals) => active && setAll(goals)).catch(() => {})
    return () => { active = false }
  }, [farmId, version, owner])

  const change = async (action: (token: string) => Promise<void>): Promise<boolean> => {
    if (!owner) return false
    setWorking(true)
    setError(null)
    try {
      await action(owner)
      setAll(await api.getGoals(farmId, owner))
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        dropOwnerToken(farmId)
        setError('농장 열쇠가 바뀌어서 이 브라우저에서는 더 이상 목표를 바꿀 수 없어요.')
      } else {
        setError('목표를 바꾸지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      }
      return false
    } finally {
      setWorking(false)
    }
  }

  return {
    all,
    owner: owner != null,
    working,
    error,
    add: (farmerId, section, itemId, target) =>
      void change(async (token) => { await api.addGoal(farmId, { farmerId, section, itemId, target }, token) }),
    addCustom: (farmerId, title) =>
      change(async (token) => { await api.addGoal(farmId, { farmerId, section: 'custom', title }, token) }),
    setDone: (id, done) => void change(async (token) => { await api.setGoalDone(farmId, id, done, token) }),
    remove: (id) => void change((token) => api.deleteGoal(farmId, id, token)),
  }
}
