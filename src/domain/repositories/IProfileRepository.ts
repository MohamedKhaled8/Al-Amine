import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { Profile } from '../entities/Profile';
import { UserRole, UserStatus } from '../enums';

export interface ProfileFilter {
  readonly role?: UserRole;
  readonly status?: UserStatus;
  readonly search?: string;
}

export interface UpdateProfileInput {
  readonly fullName?: string;
  readonly phone?: string | null;
  readonly avatarUrl?: string | null;
  readonly status?: UserStatus;
  readonly role?: UserRole;
}

export interface IProfileRepository {
  getById(id: string): Promise<Result<Profile, AppError>>;
  list(filter?: ProfileFilter): Promise<Result<readonly Profile[], AppError>>;
  update(id: string, input: UpdateProfileInput): Promise<Result<Profile, AppError>>;
}
