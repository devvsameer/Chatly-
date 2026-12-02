import type { NextFunction, Request, Response } from 'express'
import type { ZodTypeAny } from 'zod'
import { AppError } from '../lib/errors.js'

type Source = 'body' | 'query' | 'params'

/** Validates and replaces req[source] with the parsed value. */
export function validate(schema: ZodTypeAny, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const issue = result.error.issues[0]
      next(new AppError(400, 'VALIDATION', issue?.message ?? 'Invalid request'))
      return
    }
    if (source === 'body') req.body = result.data
    if (source === 'query') req.query = result.data
    if (source === 'params') req.params = result.data
    next()
  }
}
