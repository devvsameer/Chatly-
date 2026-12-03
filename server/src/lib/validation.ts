import { z } from 'zod'
import { COLOR_REGEX, USERNAME_REGEX } from '../models/User.js'

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(USERNAME_REGEX, 'Use 3–20 lowercase letters, numbers or underscores')

export const passwordSchema = z
  .string()
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password must be at most 72 characters')

export const colorSchema = z.string().regex(COLOR_REGEX, 'Use a hex color like #059669')

export const mediaUrlSchema = z
  .string()
  .url('Must be a valid URL')
  .max(2000)
  .refine((value) => /^https?:\/\//i.test(value), 'Must be an http(s) URL')

export const signupSchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    displayName: z.string().trim().min(1).max(40).optional(),
  })
  .strict()

export const loginSchema = z
  .object({
    username: z.string().trim().toLowerCase().min(1, 'Enter your username'),
    password: z.string().min(1, 'Enter your password'),
  })
  .strict()

export const patchMeSchema = z
  .object({
    username: usernameSchema.optional(),
    displayName: z.string().trim().min(1).max(40).optional(),
    avatarUrl: mediaUrlSchema.nullable().optional(),
    settings: z
      .object({
        appTheme: z.enum(['light', 'dark', 'system']).optional(),
        chatBg: z
          .object({
            kind: z.enum(['solid', 'image']),
            color: colorSchema.optional(),
            url: mediaUrlSchema.nullable().optional(),
          })
          .strict()
          .optional(),
        bubbleColor: colorSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

export const sendRequestSchema = z.object({ username: usernameSchema }).strict()

export const messagePageQuerySchema = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
})

export const uploadKindSchema = z.object({
  kind: z.enum(['avatar', 'wallpaper', 'chat', 'sticker']),
})

export const socketMessageSchema = z
  .object({
    chatId: z.string().min(1),
    type: z.enum(['text', 'image', 'gif', 'sticker']),
    text: z.string().trim().max(4000).optional(),
    mediaUrl: mediaUrlSchema.optional(),
    viewOnce: z.boolean().optional(),
    tempId: z.string().max(100).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.type === 'text' && !value.text) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['text'], message: 'Message text is required' })
    }
    if (value.type !== 'text' && !value.mediaUrl) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['mediaUrl'], message: 'Media URL is required' })
    }
    if (value.viewOnce && value.type !== 'image') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['viewOnce'],
        message: 'Only photos can be view-once',
      })
    }
  })

export const forwardMessageSchema = z.object({ toChatId: z.string().min(1) }).strict()

export const gifQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  limit: z.coerce.number().int().min(1).max(50).default(24),
})

export const editMessageSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty')
      .max(4000, 'Messages can be at most 4000 characters'),
  })
  .strict()

export const socketReadSchema = z.object({ chatId: z.string().min(1) }).strict()
export const socketDeliveredSchema = z.object({ messageId: z.string().min(1) }).strict()
export const socketTypingSchema = z
  .object({ chatId: z.string().min(1), isTyping: z.boolean() })
  .strict()
