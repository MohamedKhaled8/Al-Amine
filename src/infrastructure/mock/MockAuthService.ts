import { AuthSessionDTO } from '@application/dtos';
import {
  ChangeEmailInput,
  ChangePasswordInput,
  EmailChangeResult,
  EmailVerificationResult,
  IAuthService,
  PasswordResetRequestResult,
  SignInInput,
  SignUpInput,
  SignUpResultDTO,
  UpdateProfileInput,
  VerificationEmailResult,
} from '@application/services/IAuthService';
import { AppError, ErrorCode } from '@domain/common/AppError';
import { err, ok, Result } from '@domain/common/Result';
import { Profile } from '@domain/entities/Profile';
import { UserRole, UserStatus } from '@domain/enums';

import { ROLE_LABEL } from './mockRoles';
import { insertRow, updateRow } from './mockStore';
import { findMockUserByEmail, type MockUser } from './mockUsers';

const STATUS_MAP: Record<MockUser['status'], UserStatus> = {
  active: UserStatus.ACTIVE,
  inactive: UserStatus.INACTIVE,
  pending: UserStatus.PENDING,
  suspended: UserStatus.SUSPENDED,
};

const DEMO_SESSION_KEY = 'alamin-demo-auth-session';

function profileOf(user: MockUser): Profile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: STATUS_MAP[user.status],
    phone: user.phone,
    guardianPhone: user.guardianPhone ?? null,
    accountType: user.accountType === 'guardian' ? 'guardian' : user.accountType === 'student' ? 'student' : undefined,
    avatarUrl: null,
    createdAt: `${user.joined}T08:00:00`,
    updatedAt: new Date().toISOString(),
    emailVerified: true,
    pendingEmail: null,
  };
}

function readDemoSession(): AuthSessionDTO | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSessionDTO;
  } catch {
    return null;
  }
}

function writeDemoSession(session: AuthSessionDTO | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (session) window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    /* ignore unavailable storage */
  }
}

/**
 * Explicit demo-only authentication. This is never selected implicitly: it
 * requires `VITE_AUTH_PROVIDER=demo` and is clearly labelled in the UI.
 */
export class MockAuthService implements IAuthService {
  public readonly provider = {
    id: 'demo' as const,
    label: 'وضع العرض التجريبي',
    isDemo: true,
    requiresEmailVerification: false,
  };

  private readonly listeners = new Set<(session: AuthSessionDTO | null) => void>();

  public async signIn(input: SignInInput): Promise<Result<AuthSessionDTO, AppError>> {
    const email = input.email.trim().toLowerCase();
    const user = findMockUserByEmail(email);

    if (!user || user.password !== input.password) {
      this.log({ user, email, result: 'failed', note: 'بيانات دخول غير صحيحة' });
      return err(
        new AppError(ErrorCode.UNAUTHORIZED, 'بيانات الدخول غير صحيحة.', {
          details: { code: 'INVALID_CREDENTIALS' },
        }),
      );
    }

    if (user.status !== 'active') {
      this.log({ user, email, result: 'failed', note: `حساب ${user.status}` });
      return err(AppError.forbidden('هذا الحساب غير متاح حاليًا. يرجى مراجعة إدارة المجمع.'));
    }

    const at = new Date().toISOString();
    updateRow('users', user.id, { lastLogin: at, loginCount: user.loginCount + 1 });
    this.log({ user, email, result: 'success', note: `دخول ${ROLE_LABEL[user.role] ?? user.role}` });

    const session: AuthSessionDTO = {
      userId: user.id,
      accessToken: `demo-token.${user.id}`,
      expiresAt: null,
      profile: profileOf(user),
    };
    writeDemoSession(session);
    this.emit(session);
    return ok(session);
  }

  public async signUp(input: SignUpInput): Promise<Result<SignUpResultDTO, AppError>> {
    const email = input.email.trim().toLowerCase();
    if (findMockUserByEmail(email)) {
      return err(
        new AppError(ErrorCode.CONFLICT, 'تعذر إنشاء الحساب بهذا البريد.', {
          details: { code: 'EMAIL_IN_USE' },
        }),
      );
    }

    const now = new Date().toISOString();
    const user: MockUser = {
      id: `usr-${Date.now()}`,
      fullName: input.fullName.trim() || 'مستخدم جديد',
      email,
      password: input.password,
      role: UserRole.STUDENT,
      status: 'active',
      phone: input.phone ?? '',
      guardianPhone: input.guardianPhone,
      halaqa: 'بانتظار التوزيع',
      accountType: input.accountType === 'guardian' ? 'guardian' : 'student',
      joined: now.slice(0, 10),
      lastLogin: now,
      loginCount: 1,
      twoFactor: false,
      demo: false,
      permissions: [],
    };

    insertRow('users', {
      ...user,
      name: user.fullName,
      roleLabel: ROLE_LABEL[UserRole.STUDENT],
      permissions: [],
    });
    this.log({ user, email, result: 'success', note: 'تسجيل حساب جديد (عرض تجريبي)' });

    const session: AuthSessionDTO = {
      userId: user.id,
      accessToken: `demo-token.${user.id}`,
      expiresAt: null,
      profile: profileOf(user),
    };
    writeDemoSession(session);
    this.emit(session);
    return ok({ requiresEmailVerification: false, session, devVerificationUrl: null });
  }

  public async signOut(): Promise<Result<void, AppError>> {
    writeDemoSession(null);
    this.emit(null);
    return ok(undefined);
  }

  public async getSession(): Promise<Result<AuthSessionDTO | null, AppError>> {
    return ok(readDemoSession());
  }

  public onAuthStateChange(listener: (session: AuthSessionDTO | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public async requestPasswordReset(
    _email: string,
  ): Promise<Result<PasswordResetRequestResult, AppError>> {
    return ok({ devResetUrl: null });
  }

  public async resetPassword(_input: { token: string; password: string }): Promise<Result<void, AppError>> {
    return err(
      new AppError(ErrorCode.VALIDATION_ERROR, 'إعادة تعيين كلمة المرور غير متاحة في وضع العرض.', {
        details: { code: 'DEMO_MODE' },
      }),
    );
  }

  public async verifyEmail(_token: string): Promise<Result<EmailVerificationResult, AppError>> {
    return ok({ verified: true, emailChanged: false, email: '' });
  }

  public async resendVerificationEmail(
    _email?: string,
  ): Promise<Result<VerificationEmailResult, AppError>> {
    return ok({ devVerificationUrl: null });
  }

  public async changePassword(input: ChangePasswordInput): Promise<Result<void, AppError>> {
    const session = readDemoSession();
    const user = session ? findMockUserByEmail(session.profile?.email ?? '') : undefined;
    if (!user) return err(AppError.unauthorized('يرجى تسجيل الدخول أولًا.'));
    if (user.password !== input.currentPassword) {
      return err(
        new AppError(ErrorCode.VALIDATION_ERROR, 'كلمة المرور الحالية غير صحيحة.', {
          details: { code: 'INVALID_CURRENT_PASSWORD' },
        }),
      );
    }
    return ok(undefined);
  }

  public async requestEmailChange(input: ChangeEmailInput): Promise<Result<EmailChangeResult, AppError>> {
    void input;
    return err(
      new AppError(ErrorCode.VALIDATION_ERROR, 'تغيير البريد غير متاح في وضع العرض التجريبي.', {
        details: { code: 'DEMO_MODE' },
      }),
    );
  }

  public async updateProfile(input: UpdateProfileInput): Promise<Result<Profile, AppError>> {
    const session = readDemoSession();
    if (!session?.profile) return err(AppError.unauthorized('يرجى تسجيل الدخول أولًا.'));
    const profile: Profile = {
      ...session.profile,
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || null,
      updatedAt: new Date().toISOString(),
    };
    const next = { ...session, profile };
    writeDemoSession(next);
    this.emit(next);
    return ok(profile);
  }

  private emit(session: AuthSessionDTO | null): void {
    for (const listener of this.listeners) listener(session);
  }

  private log(input: {
    user?: MockUser;
    email: string;
    result: 'success' | 'failed';
    note: string;
  }): void {
    const at = new Date().toISOString();
    insertRow('loginActivity', {
      userId: input.user?.id ?? 'anonymous',
      userName: input.user?.fullName ?? input.email,
      email: input.email,
      role: input.user?.role ?? UserRole.STUDENT,
      at,
      ip: '127.0.0.1',
      device: 'هذا الجهاز',
      browser: 'المتصفح الحالي',
      location: 'بيانات تجريبية',
      result: input.result,
      method: 'password',
      note: input.note,
    });
  }
}
