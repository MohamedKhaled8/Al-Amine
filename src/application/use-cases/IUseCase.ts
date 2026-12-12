import { AppError } from '@domain/common/AppError';
import { Result } from '@domain/common/Result';

export interface IUseCase<TInput, TOutput> {
  execute(input: TInput): Promise<Result<TOutput, AppError>>;
}
