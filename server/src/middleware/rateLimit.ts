import rateLimit from 'express-rate-limit'

const message = (text: string) => ({ error: { code: 'RATE_LIMITED', message: text } })

export const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many attempts. Please wait a minute and try again.'),
})

export const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many uploads. Please wait a few minutes.'),
})

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many requests. Please slow down.'),
})
