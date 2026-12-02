import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { meDto } from '../lib/dto.js'
import { signToken } from '../lib/jwt.js'
import { validate } from '../middleware/validate.js'
import { loginSchema, signupSchema } from '../lib/validation.js'
import { User } from '../models/User.js'

export const authRouter = Router()

const BCRYPT_ROUNDS = 12

authRouter.post(
  '/signup',
  validate(signupSchema),
  asyncHandler(async (req, res) => {
    const { username, password, displayName } = signupSchema.parse(req.body)

    const existing = await User.exists({ usernameLower: username })
    if (existing) {
      throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken')
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    const user = await User.create({
      username,
      usernameLower: username,
      passwordHash,
      displayName: displayName?.trim() || username,
    })

    res.status(201).json({ token: signToken(String(user._id)), user: meDto(user) })
  }),
)

authRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { username, password } = loginSchema.parse(req.body)

    const user = await User.findOne({ usernameLower: username }).select('+passwordHash')
    if (!user) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password')

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password')

    res.json({ token: signToken(String(user._id)), user: meDto(user) })
  }),
)
