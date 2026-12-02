import jwt, { type SignOptions } from 'jsonwebtoken'
import { config } from '../config.js'

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
  })
}

/** Returns the user id from a valid token, or null. */
export function verifyToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret)
    if (typeof payload === 'string' || !payload.sub) return null
    return String(payload.sub)
  } catch {
    return null
  }
}
