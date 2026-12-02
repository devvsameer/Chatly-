import http from 'node:http'
import mongoose from 'mongoose'
import { app } from './app.js'
import { config } from './config.js'
import { initSocket } from './socket/index.js'

async function main(): Promise<void> {
  await mongoose.connect(config.mongoUri)
  console.log('[db] MongoDB connected')

  const server = http.createServer(app)
  initSocket(server)

  server.listen(config.port, () => {
    console.log(`[server] Listening on http://localhost:${config.port}`)
    console.log(`[server] Allowing client origin(s): ${config.clientOrigins.join(', ')}`)
  })

  const shutdown = (signal: string) => {
    console.log(`[server] ${signal} received, shutting down`)
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0))
    })
    setTimeout(() => process.exit(1), 10_000).unref()
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

main().catch((error: unknown) => {
  console.error('[fatal] Could not start the server:', error)
  process.exit(1)
})
