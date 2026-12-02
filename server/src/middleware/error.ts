import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'
import multer from 'multer'
import { ZodError } from 'zod'
import { config } from '../config.js'
import { AppError } from '../lib/errors.js'

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  )
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.originalUrl}` },
  })
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return

  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } })
    return
  }

  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    const text =
      error.code === 'LIMIT_FILE_SIZE' ? 'That file is too large' : 'Could not read the upload'
    res.status(status).json({ error: { code: 'UPLOAD_REJECTED', message: text } })
    return
  }

  if (error instanceof ZodError) {
    const issue = error.issues[0]
    res.status(400).json({ error: { code: 'VALIDATION', message: issue?.message ?? 'Invalid request' } })
    return
  }

  if (isDuplicateKeyError(error)) {
    res.status(409).json({ error: { code: 'DUPLICATE', message: 'That value is already taken' } })
    return
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid identifier' } })
    return
  }

  console.error('[error]', error)
  res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: config.isProd ? 'Something went wrong. Please try again.' : String(error),
    },
  })
}
