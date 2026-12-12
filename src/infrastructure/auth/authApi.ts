import { AppError, ErrorCode } from '@domain/common/AppError';
import { env } from '@infrastructure/config/env';

export interface ApiErrorBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: Record<string, unknown>;
  };
}

export class AuthApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function authApiUrl(path: string): string {
  const base = env.authApiUrl || '/api';
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function authApiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(authApiUrl(path), {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (cause) {
    throw new AppError(
      ErrorCode.EXTERNAL_SERVICE_ERROR,
      'تعذر الاتصال بخدمة المصادقة. تحقق من تشغيل الخادم ثم أعد المحاولة.',
      { cause, details: { code: 'NETWORK_ERROR' } },
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const body = (payload ?? {}) as ApiErrorBody;
    throw new AuthApiError(
      response.status,
      body.error?.code ?? 'UNKNOWN_ERROR',
      body.error?.message ?? 'تعذر إكمال الطلب.',
      body.error?.details,
    );
  }

  return payload as T;
}

export function mapAuthApiError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (!(error instanceof AuthApiError)) {
    return AppError.external('حدث خطأ غير متوقع. يرجى المحاولة لاحقًا.', error);
  }

  const details = { code: error.code, ...(error.details ?? {}) };
  switch (error.code) {
    case 'UNAUTHORIZED':
      return new AppError(ErrorCode.UNAUTHORIZED, error.message, { details });
    case 'INVALID_CREDENTIALS':
      return new AppError(ErrorCode.UNAUTHORIZED, 'بيانات الدخول غير صحيحة.', { details });
    case 'EMAIL_NOT_VERIFIED':
      return new AppError(ErrorCode.EMAIL_NOT_VERIFIED, error.message, { details });
    case 'RATE_LIMITED':
      return new AppError(ErrorCode.RATE_LIMITED, error.message, { details });
    case 'FORBIDDEN':
    case 'CANNOT_MODIFY_SELF':
      return new AppError(ErrorCode.FORBIDDEN, error.message, { details });
    case 'NOT_FOUND':
      return new AppError(ErrorCode.NOT_FOUND, error.message, { details });
    case 'CONFLICT':
    case 'EMAIL_IN_USE':
    case 'LAST_ADMIN':
      return new AppError(ErrorCode.CONFLICT, error.message, { details });
    case 'VALIDATION_ERROR':
    case 'INVALID_TOKEN':
    case 'INVALID_CURRENT_PASSWORD':
    case 'INVALID_JSON':
      return new AppError(ErrorCode.VALIDATION_ERROR, error.message, { details });
    default:
      return new AppError(ErrorCode.EXTERNAL_SERVICE_ERROR, error.message, { details });
  }
}
