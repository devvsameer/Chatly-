import type { Server } from 'socket.io'

let io: Server | null = null

export function setIO(server: Server): void {
  io = server
}

export function userRoom(userId: string): string {
  return `user:${userId}`
}

/** Emits to every socket of a user (all their devices). */
export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(userRoom(userId)).emit(event, payload)
}

export function emitToUsers(userIds: string[], event: string, payload: unknown): void {
  for (const userId of userIds) emitToUser(userId, event, payload)
}
