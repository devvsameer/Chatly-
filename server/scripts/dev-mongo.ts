/**
 * Local development database.
 *
 * Starts an in-memory MongoDB (data persisted in ./.data/mongo) so the app can run
 * without installing MongoDB. Production uses MONGODB_URI (Atlas) instead.
 */
import { mkdir } from 'node:fs/promises'
import { MongoMemoryServer } from 'mongodb-memory-server'

const port = Number(process.env.MONGO_PORT ?? 27017)
const dbPath = './.data/mongo'

await mkdir(dbPath, { recursive: true })

const mongod = await MongoMemoryServer.create({
  instance: {
    port,
    dbPath,
    storageEngine: 'wiredTiger',
  },
})

console.log(`[dev-mongo] ready at ${mongod.getUri()}`)
console.log('[dev-mongo] press Ctrl+C to stop')

const shutdown = async (signal: string) => {
  console.log(`[dev-mongo] ${signal} received, stopping`)
  await mongod.stop({ doCleanup: false })
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
