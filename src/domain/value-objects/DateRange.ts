import { AppError } from '../common/AppError';
import { Result, err, ok } from '../common/Result';

export class DateRange {
  public readonly start: Date;
  public readonly end: Date;

  private constructor(start: Date, end: Date) {
    this.start = start;
    this.end = end;
  }

  public static create(start: Date, end: Date): Result<DateRange, AppError> {
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return err(AppError.validation('DateRange requires valid Date instances'));
    }
    if (end.getTime() < start.getTime()) {
      return err(AppError.validation('DateRange end cannot precede start'));
    }
    return ok(new DateRange(new Date(start), new Date(end)));
  }
}
