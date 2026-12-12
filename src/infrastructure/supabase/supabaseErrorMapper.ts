import { PostgrestError } from '@supabase/supabase-js';
import { AppError, ErrorCode } from '@domain/common/AppError';

export const mapPostgrestError = (error: PostgrestError): AppError => {
  switch (error.code) {
    case 'PGRST116':
      return AppError.notFound('Record');
    case '23505':
      return AppError.conflict(error.message);
    case '23503':
    case '23514':
    case '22P02':
      return AppError.validation(error.message, { code: error.code });
    case '42501':
      return AppError.forbidden(error.message);
    default:
      return new AppError(ErrorCode.EXTERNAL_SERVICE_ERROR, error.message, {
        details: { code: error.code, hint: error.hint },
        cause: error,
      });
  }
};
