const STATUS = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  EMAIL_NOT_VERIFIED: 403,
  FORBIDDEN: 403,
  PLAN_REQUIRED: 402,
  NOT_FOUND: 404,
  CONFLICT: 409,
  EVENT_FULL: 409,
  /** Ya hay alguien con ese nombre en el evento: el navegador pregunta si es otra persona. */
  DUPLICATE_NAME: 409,
  INVALID_STATE: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA: 415,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof STATUS;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
    this.fields = fields;
  }
}

export const notFound = (what = "El recurso") => new AppError("NOT_FOUND", `${what} no existe o no tienes acceso.`);
export const invalidState = (message: string) => new AppError("INVALID_STATE", message);

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
