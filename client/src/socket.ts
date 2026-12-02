import { io, type Socket } from 'socket.io-client'
import { getToken } from './lib/storage'

const SOCKET_URL: string =
  (import.meta.env.VITE_SOCKET_URL as string | undefined) ?? 'http://localhost:4000'

let socket: Socket | null = null

/** Connects (or returns the existing connection) using the stored JWT. */
export function connectSocket(): Socket {
  if (socket) {
    socket.auth = { token: getToken() ?? '' }
    if (!socket.connected) socket.connect()
    return socket
  }

  socket = io(SOCKET_URL, {
    autoConnect: false,
    auth: { token: getToken() ?? '' },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 6000,
  })
  socket.connect()
  return socket
}

export function getSocket(): Socket | null {
  return socket
}

export function disconnectSocket(): void {
  if (!socket) return
  socket.removeAllListeners()
  socket.disconnect()
  socket = null
}
