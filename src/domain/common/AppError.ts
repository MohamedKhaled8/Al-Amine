export enum ErrorCode {
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  CONFLICT = 'CONFLICT',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  RATE_LIMITED = 'RATE_LIMITED',
  EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;
  public readonly cause?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    options?: {
      details?: Record<string, unknown>;
      cause?: unknown;
    },
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = options?.details;
    this.cause = options?.cause;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  public static unauthorized(message = 'Authentication required'): AppError {
    return new AppError(ErrorCode.UNAUTHORIZED, message);
  }

  public static forbidden(message = 'Insufficient permissions'): AppError {
    return new AppError(ErrorCode.FORBIDDEN, message);
  }

  public static notFound(entity: string, id?: string): AppError {
    const suffix = id ? ` (${id})` : '';
    return new AppError(ErrorCode.NOT_FOUND, `${entity}${suffix} not found`);
  }

  public static validation(
    message: string,
    details?: Record<string, unknown>,
  ): AppError {
    return new AppError(ErrorCode.VALIDATION_ERROR, message, { details });
  }

  public static conflict(message: string): AppError {
    return new AppError(ErrorCode.CONFLICT, message);
  }

  public static external(message: string, cause?: unknown): AppError {
    return new AppError(ErrorCode.EXTERNAL_SERVICE_ERROR, message, { cause });
  }
}
