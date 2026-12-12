import { AppError } from '../common/AppError';
import { Result, err, ok } from '../common/Result';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  public static create(raw: string): Result<Email, AppError> {
    const normalized = raw.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      return err(AppError.validation('Invalid email address format'));
    }
    return ok(new Email(normalized));
  }

  public toString(): string {
    return this.value;
  }
}
