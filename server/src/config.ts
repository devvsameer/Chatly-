import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/chatly'),
  JWT_SECRET: z.string().min(16).optional(),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SERVER_URL: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  GIPHY_API_KEY: z.string().optional(),
  TENOR_API_KEY: z.string().optional(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('[config] Invalid environment variables:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

const env = parsed.data

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') {
    console.error('[config] JWT_SECRET is required in production')
    process.exit(1)
  }
  console.warn('[config] JWT_SECRET is not set — using an insecure development secret')
}

const cloudinaryEnabled = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
)

if (!cloudinaryEnabled && env.NODE_ENV !== 'test') {
  console.warn('[config] Cloudinary is not configured — uploads will be stored locally in ./uploads')
}

export const config = {
  nodeEnv: env.NODE_ENV,
  isProd: env.NODE_ENV === 'production',
  port: env.PORT,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET ?? 'dev-only-insecure-secret-change-me-please',
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  clientOrigins: env.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  serverUrl: env.SERVER_URL ?? `http://localhost:${env.PORT}`,
  cloudinary: {
    enabled: cloudinaryEnabled,
    cloudName: env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: env.CLOUDINARY_API_KEY ?? '',
    apiSecret: env.CLOUDINARY_API_SECRET ?? '',
  },
  gifs: {
    giphyKey: env.GIPHY_API_KEY ?? '',
    tenorKey: env.TENOR_API_KEY ?? '',
  },
} as const
