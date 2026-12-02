import { Types } from 'mongoose'
import { AppError } from '../lib/errors.js'
import { verifyToken } from '../lib/jwt.js'
import { asyncHandler } from '../lib/asyncHandler.js'
import { User } from '../models/User.js'

/** Requires a valid `Authorization: Bearer <jwt>` header and loads the user. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required')
  }

  const token = header.slice('Bearer '.length).trim()
  const userId = verifyToken(token)
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'UNAUTHORIZED', 'Your session has expired, please log in again')
  }

  const user = await User.findById(userId)
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Your session has expired, please log in again')
  }

  req.user = user
  next()
})
