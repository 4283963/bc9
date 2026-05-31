import { useEffect, useRef } from 'react'
import { useRadarStore } from '../store/radarStore'
import { WebSocketMessage, RadarScan, StuckAlert } from '../types'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws'

export const useWebSocket = () => {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectRef = useRef<number>(0)
  const maxReconnectDelay = 5000

  const { processScan, processStuckAlert, setConnected } = useRadarStore()

  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(WS_URL)
        wsRef.current = ws

        ws.onopen = () => {
          console.log('WebSocket connected')
          setConnected(true)
          reconnectRef.current = 0
        }

        ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data)
            if (message.type === 'scan') {
              processScan(message.data as RadarScan)
            } else if (message.type === 'stuck_alert') {
              processStuckAlert(message.data as StuckAlert)
            }
          } catch (err) {
            console.error('Failed to parse WebSocket message:', err)
          }
        }

        ws.onerror = (error) => {
          console.error('WebSocket error:', error)
        }

        ws.onclose = () => {
          console.log('WebSocket disconnected')
          setConnected(false)

          const delay = Math.min(
            1000 * Math.pow(2, reconnectRef.current),
            maxReconnectDelay
          )
          reconnectRef.current++

          setTimeout(() => {
            console.log(`Reconnecting in ${delay}ms...`)
            connect()
          }, delay)
        }
      } catch (err) {
        console.error('Failed to create WebSocket:', err)
      }
    }

    connect()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  return wsRef
}
