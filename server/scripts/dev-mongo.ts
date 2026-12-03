/**
 * Local development database.
 *
 * Starts an in-memory MongoDB (data persisted in ./.data/mongo) so the app can run
 * without installing MongoDB. Production uses MONGODB_URI (Atlas) instead.
 *
 * Two Windows-specific guards:
 * - If a previous run was killed hard, the persisted WiredTiger files can make the
 *   bundled mongod crash during recovery. The old directory is then moved aside
 *   (never deleted) and a fresh one is created automatically.
 * - Port generation is disabled so the server always finds Mongo on MONGO_PORT.
 *   A crashed instance can hold the port for a moment, so startup retries briefly.
 */
import { mkdir, rename } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { MongoMemoryServer } from 'mongodb-memory-server'

const port = Number(process.env.MONGO_PORT ?? 27017)
const dbPath = './.data/mongo'
const MAX_ATTEMPTS = 6

function isRecoveryCrash(error: unknown): boolean {
  return error instanceof Error && /closed unexpectedly|UnexpectedCloseError/i.test(error.message)
}

function isPortBusy(error: unknown): boolean {
  return error instanceof Error && /port .*already in use|EADDRINUSE/i.test(error.message)
}

async function startMongo(): Promise<MongoMemoryServer> {
  await mkdir(dbPath, { recursive: true })
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await MongoMemoryServer.create({
        instance: {
          port,
          dbPath,
          storageEngine: 'wiredTiger',
          // Always use the requested port; the server config points at it.
          portGeneration: false,
        },
      })
    } catch (error) {
      if (!isPortBusy(error) || attempt >= MAX_ATTEMPTS) throw error
      console.warn(`[dev-mongo] port ${port} is still busy, retrying (${attempt}/${MAX_ATTEMPTS})`)
      await delay(1000)
    }
  }
}

let mongod: MongoMemoryServer
try {
  mongod = await startMongo()
} catch (error) {
  if (!isRecoveryCrash(error)) throw error
  const backup = `${dbPath}-corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`
  console.warn(`[dev-mongo] the saved database could not be opened; moving it to ${backup}`)
  await rename(dbPath, backup)
  console.warn('[dev-mongo] starting with a fresh database — run `npm run seed:demo` to restore demo accounts')
  mongod = await startMongo()
}

console.log(`[dev-mongo] ready at ${mongod.getUri()}`)
console.log('[dev-mongo] press Ctrl+C to stop')

const shutdown = async (signal: string) => {
  console.log(`[dev-mongo] ${signal} received, stopping`)
  await mongod.stop({ doCleanup: false })
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
