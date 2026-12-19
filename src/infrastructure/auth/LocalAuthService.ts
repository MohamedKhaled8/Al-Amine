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
import { AppError } from '@domain/common/AppError';
import { err, ok, Result } from '@domain/common/Result';
import { Profile } from '@domain/entities/Profile';

import { authApiRequest, mapAuthApiError } from './authApi';

interface SessionResponse {
  readonly userId: string;
  readonly profile: Profile;
  readonly expiresAt: number | null;
}

const toSession = (payload: SessionResponse): AuthSessionDTO => ({
  userId: payload.userId,
  accessToken: '',
  expiresAt: payload.expiresAt ?? null,
  profile: payload.profile,
});

/**
 * Secure local auth adapter (SQLite + httpOnly cookie sessions).
 *
 * Used when Supabase is not configured so that authentication is backed by a
 * real server and database instead of the old in-browser demo accounts.
 */
export class LocalAuthService implements IAuthService {
  public readonly provider = {
    id: 'local' as const,
    label: 'خدمة المصادقة المحلية',
    isDemo: false,
    requiresEmailVerification: false,
  };

  private readonly listeners = new Set<(session: AuthSessionDTO | null) => void>();

  public async signIn(input: SignInInput): Promise<Result<AuthSessionDTO, AppError>> {
    try {
      const payload = await authApiRequest<SessionResponse>('/auth/login', {
        method: 'POST',
        body: { email: input.email, password: input.password },
      });
      const session = toSession(payload);
      this.emit(session);
      return ok(session);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async signUp(input: SignUpInput): Promise<Result<SignUpResultDTO, AppError>> {
    try {
      const payload = await authApiRequest<SessionResponse>('/auth/register', {
        method: 'POST',
        body: {
          fullName: input.fullName,
          email: input.email,
          password: input.password,
          phone: input.phone,
          guardianPhone: input.guardianPhone,
          accountType: input.accountType,
        },
      });
      const session = toSession(payload);
      this.emit(session);
      return ok({ requiresEmailVerification: false, session, devVerificationUrl: null });
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async signOut(): Promise<Result<void, AppError>> {
    try {
      await authApiRequest('/auth/logout', { method: 'POST' });
      this.emit(null);
      return ok(undefined);
    } catch (error) {
      this.emit(null);
      return err(mapAuthApiError(error));
    }
  }

  public async getSession(): Promise<Result<AuthSessionDTO | null, AppError>> {
    try {
      const payload = await authApiRequest<SessionResponse>('/auth/session');
      return ok(toSession(payload));
    } catch (error) {
      const mapped = mapAuthApiError(error);
      if (mapped.code === 'UNAUTHORIZED') return ok(null);
      return err(mapped);
    }
  }

  public onAuthStateChange(listener: (session: AuthSessionDTO | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public async requestPasswordReset(
    email: string,
  ): Promise<Result<PasswordResetRequestResult, AppError>> {
    try {
      const payload = await authApiRequest<{ devResetUrl?: string | null }>('/auth/password/forgot', {
        method: 'POST',
        body: { email },
      });
      return ok({ devResetUrl: payload.devResetUrl ?? null });
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async resetPassword(input: { token: string; password: string }): Promise<Result<void, AppError>> {
    try {
      await authApiRequest('/auth/password/reset', {
        method: 'POST',
        body: input,
      });
      this.emit(null);
      return ok(undefined);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async verifyEmail(token: string): Promise<Result<EmailVerificationResult, AppError>> {
    try {
      const payload = await authApiRequest<EmailVerificationResult>('/auth/email/verify', {
        method: 'POST',
        body: { token },
      });
      return ok(payload);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async resendVerificationEmail(email?: string): Promise<Result<VerificationEmailResult, AppError>> {
    try {
      const payload = await authApiRequest<{ devVerificationUrl?: string | null }>('/auth/email/resend', {
        method: 'POST',
        body: { email },
      });
      return ok({ devVerificationUrl: payload.devVerificationUrl ?? null });
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async changePassword(input: ChangePasswordInput): Promise<Result<void, AppError>> {
    try {
      await authApiRequest('/auth/password/change', {
        method: 'POST',
        body: input,
      });
      this.emit(null);
      return ok(undefined);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async requestEmailChange(input: ChangeEmailInput): Promise<Result<EmailChangeResult, AppError>> {
    try {
      const payload = await authApiRequest<EmailChangeResult>('/auth/email/change', {
        method: 'POST',
        body: input,
      });
      return ok(payload);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async updateProfile(input: UpdateProfileInput): Promise<Result<Profile, AppError>> {
    try {
      const payload = await authApiRequest<{ profile: Profile }>('/auth/profile', {
        method: 'PATCH',
        body: input,
      });
      return ok(payload.profile);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  private emit(session: AuthSessionDTO | null): void {
    for (const listener of this.listeners) listener(session);
  }
}
