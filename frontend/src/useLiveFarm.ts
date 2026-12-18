import { Client } from '@stomp/stompjs'
import { useEffect, useState } from 'react'
import { ApiError, api, type FarmView } from './api'
import { useOwnerToken } from './owners'

export type LiveStatus = 'connecting' | 'live' | 'reconnecting'

function webSocketUrl() {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${window.location.host}/ws`
}

/** 서버가 가장 나중에 받은 상태를 쓴다(조회와 실시간 메시지의 순서가 엇갈릴 수 있다). */
function newer(current: FarmView | null, incoming: FarmView): FarmView {
  if (!current?.lastReceivedAt || !incoming.lastReceivedAt) return incoming
  return incoming.lastReceivedAt >= current.lastReceivedAt ? incoming : current
}

/**
 * 농장을 불러오고 실시간 갱신을 구독한다. (재)연결할 때마다 상태를 다시 가져와서
 * 소켓이 끊긴 동안 보낸 갱신도 놓치지 않는다.
 * 농장이 바뀌면 상태가 새로 시작되도록 농장마다 `key`를 주어 마운트한다.
 */
export function useLiveFarm(farmId: string) {
  // 주인이면 비공개로 돌린 탭의 데이터도 받는다. 실시간 메시지는 누구나 받는 것이라 그 데이터가 빠져 있다.
  const owner = useOwnerToken(farmId)
  const [farm, setFarm] = useState<FarmView | null>(null)
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const [error, setError] = useState<ApiError | Error | null>(null)

  useEffect(() => {
    let active = true
    const client = new Client({
      brokerURL: webSocketUrl(),
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
    })

    // WebSocket이 막힌 곳에서도 페이지가 동작하도록 조회는 따로 한다.
    const refresh = () =>
      api
        .getFarm(farmId, owner)
        .then((fetched) => {
          if (active) setFarm((current) => newer(current, fetched))
        })
        .catch((e: Error) => {
          if (!active) return
          setError(e)
          if (e instanceof ApiError && e.status === 404) void client.deactivate()
        })

    client.onConnect = () => {
      setStatus('live')
      client.subscribe(`/topic/farms/${farmId}`, (message) => {
        const update = JSON.parse(message.body) as FarmView
        // 비공개 탭이 있으면 메시지에 그 데이터가 없으니, 주인은 새로 받아 온다.
        if (owner && update.privateSections.length > 0) void refresh()
        else setFarm((current) => newer(current, update))
      })
      void refresh() // (재)연결하는 동안 온 것을 따라잡는다
    }
    client.onWebSocketClose = () => setStatus('reconnecting')

    void refresh()
    client.activate()

    return () => {
      active = false
      void client.deactivate()
    }
  }, [farmId, owner])

  return { farm, status, error }
}
