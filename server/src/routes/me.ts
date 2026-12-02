import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { meDto, normalizeSettings, publicUser } from '../lib/dto.js'
import { getFriendIds } from '../lib/chats.js'
import { emitToUsers } from '../socket/io.js'
import { validate } from '../middleware/validate.js'
import { patchMeSchema } from '../lib/validation.js'
import { User } from '../models/User.js'

export const meRouter = Router()

meRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    res.json({ user: meDto(req.user!) })
  }),
)

meRouter.patch(
  '/me',
  validate(patchMeSchema),
  asyncHandler(async (req, res) => {
    const body = patchMeSchema.parse(req.body)
    const user = req.user!
    const previous = publicUser(user)

    if (body.username && body.username !== user.usernameLower) {
      const taken = await User.exists({
        usernameLower: body.username,
        _id: { $ne: user._id },
      })
      if (taken) throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken')
      user.username = body.username
      user.usernameLower = body.username
    }

    if (body.displayName !== undefined) user.displayName = body.displayName
    if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl

    if (body.settings) {
      const current = normalizeSettings(user.settings)
      const next = {
        appTheme: body.settings.appTheme ?? current.appTheme,
        chatBg: {
          kind: body.settings.chatBg?.kind ?? current.chatBg.kind,
          color: body.settings.chatBg?.color ?? current.chatBg.color,
          url:
            body.settings.chatBg?.url !== undefined
              ? body.settings.chatBg.url
              : current.chatBg.url,
        },
        bubbleColor: body.settings.bubbleColor ?? current.bubbleColor,
      }
      if (next.chatBg.kind === 'solid') next.chatBg.url = null
      user.settings = next
    }

    await user.save()

    const profileChanged =
      user.username !== previous.username ||
      user.displayName !== previous.displayName ||
      (user.avatarUrl ?? null) !== previous.avatarUrl
    if (profileChanged) {
      const friendIds = await getFriendIds(String(user._id))
      emitToUsers(friendIds, 'profile:updated', {
        userId: String(user._id),
        ...publicUser(user),
      })
    }

    res.json({ user: meDto(user) })
  }),
)
