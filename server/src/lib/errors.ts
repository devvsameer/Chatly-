/** Error with an HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
  }
}

/** Throws a 404 unless the value is present. */
export function assertFound<T>(value: T | null | undefined, message = 'Not found'): T {
  if (value === null || value === undefined) {
    throw new AppError(404, 'NOT_FOUND', message)
  }
  return value
}
