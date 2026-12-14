import { Client } from '@stomp/stompjs'
import { useEffect, useState } from 'react'
import { ApiError, api, type FarmView } from './api'

export type LiveStatus = 'connecting' | 'live' | 'reconnecting'

function webSocketUrl() {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${window.location.host}/ws`
}

/** Prefer the state that the server received most recently (a fetch can race with a live message). */
function newer(current: FarmView | null, incoming: FarmView): FarmView {
  if (!current?.lastReceivedAt || !incoming.lastReceivedAt) return incoming
  return incoming.lastReceivedAt >= current.lastReceivedAt ? incoming : current
}

/**
 * Loads a farm and subscribes to its live updates. The state is re-fetched after every (re)connect,
 * so updates sent while the socket was down are not missed.
 * Mount it with a `key` per farm so state starts fresh when the farm changes.
 */
export function useLiveFarm(farmId: string) {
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

    // Fetch independently of the WebSocket so the page works even where WebSockets are blocked.
    const refresh = () =>
      api
        .getFarm(farmId)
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
        setFarm((current) => newer(current, update))
      })
      void refresh() // catch up on anything sent while (re)connecting
    }
    client.onWebSocketClose = () => setStatus('reconnecting')

    void refresh()
    client.activate()

    return () => {
      active = false
      void client.deactivate()
    }
  }, [farmId])

  return { farm, status, error }
}
