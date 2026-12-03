import path from 'node:path'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config.js'
import { requireAuth } from './middleware/auth.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { apiLimiter, authLimiter, uploadLimiter } from './middleware/rateLimit.js'
import { authRouter } from './routes/auth.js'
import { chatsRouter } from './routes/chats.js'
import { gifsRouter } from './routes/gifs.js'
import { meRouter } from './routes/me.js'
import { messagesRouter } from './routes/messages.js'
import { requestsRouter } from './routes/requests.js'
import { stickersRouter } from './routes/stickers.js'
import { uploadRouter } from './routes/upload.js'
import { usersRouter } from './routes/users.js'

export const app = express()

app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use(
  cors({
    origin: config.clientOrigins,
    credentials: true,
  }),
)
app.use(express.json({ limit: '1mb' }))

app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads'), { maxAge: '7d' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'chatly-server' })
})

app.use('/api/auth', authLimiter, authRouter)

app.use('/api', apiLimiter, requireAuth)

app.use('/api', meRouter)
app.use('/api/users', usersRouter)
app.use('/api/requests', requestsRouter)
app.use('/api/chats/:chatId/messages', messagesRouter)
app.use('/api/chats', chatsRouter)
app.use('/api/gifs', gifsRouter)
app.use('/api/stickers', stickersRouter)
app.use('/api/upload', uploadLimiter, uploadRouter)

app.use(notFoundHandler)
app.use(errorHandler)
