import { UserRole, UserStatus } from '../enums';

export interface Profile {
  readonly id: string;
  readonly fullName: string;
  readonly email: string | null;
  readonly role: UserRole;
  readonly status: UserStatus;
  readonly phone: string | null;
  readonly guardianPhone?: string | null;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly emailVerified?: boolean;
  readonly pendingEmail?: string | null;
  readonly lastLoginAt?: string | null;
}
