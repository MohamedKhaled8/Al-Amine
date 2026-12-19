import { UserRole, UserStatus } from '../enums';

export type AccountType = 'student' | 'guardian';

export interface Profile {
  readonly id: string;
  readonly fullName: string;
  readonly email: string | null;
  readonly role: UserRole;
  readonly status: UserStatus;
  readonly phone: string | null;
  readonly guardianPhone?: string | null;
  /** نوع الحساب المختار عند التسجيل — وصفي فقط، الصلاحيات تأتي من role */
  readonly accountType?: AccountType;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly emailVerified?: boolean;
  readonly pendingEmail?: string | null;
  readonly lastLoginAt?: string | null;
}
