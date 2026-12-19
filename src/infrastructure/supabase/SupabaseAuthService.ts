import type { User } from '@supabase/supabase-js';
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
import { Database } from '@/types/database.types';

import { env } from '../config/env';
import { getSupabaseClient } from '../supabase/supabaseClient';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

const mapProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  role: row.role as UserRole,
  status: row.status as UserStatus,
  phone: row.phone,
  guardianPhone: row.guardian_phone ?? null,
  accountType: row.account_type === 'guardian' ? 'guardian' : 'student',
  avatarUrl: row.avatar_url,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  emailVerified: true,
  pendingEmail: null,
});

function mapSupabaseAuthError(error: { message?: string } | null, fallback: string): AppError {
  const message = (error?.message ?? '').toLowerCase();
  if (message.includes('invalid login credentials')) {
    return new AppError(ErrorCode.UNAUTHORIZED, 'بيانات الدخول غير صحيحة.', {
      details: { code: 'INVALID_CREDENTIALS' },
    });
  }
  if (message.includes('email not confirmed')) {
    return new AppError(ErrorCode.EMAIL_NOT_VERIFIED, 'يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول.', {
      details: { code: 'EMAIL_NOT_VERIFIED' },
    });
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return new AppError(ErrorCode.RATE_LIMITED, 'محاولات كثيرة جدًا. يرجى المحاولة لاحقًا.', {
      details: { code: 'RATE_LIMITED' },
    });
  }
  if (message.includes('already registered') || message.includes('already been registered')) {
    return new AppError(ErrorCode.CONFLICT, 'تعذر إنشاء الحساب بهذا البريد.', {
      details: { code: 'EMAIL_IN_USE' },
    });
  }
  if (message.includes('password should be') || message.includes('weak password')) {
    return new AppError(ErrorCode.VALIDATION_ERROR, 'كلمة المرور لا تحقق متطلبات الأمان.', {
      details: { code: 'VALIDATION_ERROR' },
    });
  }
  return AppError.external(error?.message || fallback, error);
}

/**
 * Production auth adapter backed by Supabase Auth + the `profiles` table.
 * Role/status always come from the database, never from user metadata.
 */
export class SupabaseAuthService implements IAuthService {
  public readonly provider = {
    id: 'supabase' as const,
    label: 'Supabase Auth',
    isDemo: false,
    // "Confirm email" is switched off in the project's Auth settings: sign-up
    // returns a session and the user lands on their home page straight away.
    requiresEmailVerification: false,
  };

  public async signIn(input: SignInInput): Promise<Result<AuthSessionDTO, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });
    if (error || !data.session || !data.user) {
      return err(mapSupabaseAuthError(error, 'بيانات الدخول غير صحيحة.'));
    }

    const profile = await this.loadProfile(data.user);
    if (!profile.ok) {
      await getSupabaseClient().auth.signOut();
      return profile;
    }
    if (profile.value.status !== UserStatus.ACTIVE) {
      await getSupabaseClient().auth.signOut();
      return err(
        new AppError(
          ErrorCode.FORBIDDEN,
          this.statusMessage(profile.value.status),
          { details: { code: 'ACCOUNT_' + profile.value.status.toUpperCase() } },
        ),
      );
    }

    return ok(this.toSession(data.user, data.session.access_token, data.session.expires_at, profile.value));
  }

  public async signUp(input: SignUpInput): Promise<Result<SignUpResultDTO, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo: `${this.appOrigin()}/auth/callback?next=/profile`,
        // Role is deliberately not read from client metadata: the database
        // trigger always creates regular users.
        data: {
          full_name: input.fullName.trim(),
          phone: input.phone.trim(),
          guardian_phone: input.guardianPhone.trim(),
          account_type: input.accountType,
        },
      },
    });
    if (error || !data.user) {
      return err(mapSupabaseAuthError(error, 'تعذر إنشاء الحساب.'));
    }

    if (!data.session) {
      return ok({ requiresEmailVerification: true, session: null, devVerificationUrl: null });
    }

    const profile = await this.loadProfile(data.user);
    if (!profile.ok) return profile;
    return ok({
      requiresEmailVerification: !data.user.email_confirmed_at,
      session: this.toSession(data.user, data.session.access_token, data.session.expires_at, profile.value),
      devVerificationUrl: null,
    });
  }

  public async signOut(): Promise<Result<void, AppError>> {
    if (!this.isConfigured()) return ok(undefined);
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) return err(AppError.external(error.message, error));
    return ok(undefined);
  }

  public async getSession(): Promise<Result<AuthSessionDTO | null, AppError>> {
    if (!this.isConfigured()) return ok(null);
    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) return err(mapSupabaseAuthError(error, 'تعذر استعادة الجلسة.'));
    if (!data.session?.user) return ok(null);

    const profile = await this.loadProfile(data.session.user);
    if (!profile.ok) return profile;
    if (profile.value.status !== UserStatus.ACTIVE) {
      await client.auth.signOut();
      return ok(null);
    }
    return ok(
      this.toSession(
        data.session.user,
        data.session.access_token,
        data.session.expires_at,
        profile.value,
      ),
    );
  }

  public onAuthStateChange(listener: (session: AuthSessionDTO | null) => void): () => void {
    if (!this.isConfigured()) return () => undefined;
    const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        listener(null);
        return;
      }
      void this.loadProfile(session.user).then((profile) => {
        if (!profile.ok) {
          listener(null);
          return;
        }
        listener(
          this.toSession(session.user, session.access_token, session.expires_at, profile.value),
        );
      });
    });
    return () => data.subscription.unsubscribe();
  }

  public async requestPasswordReset(
    email: string,
  ): Promise<Result<PasswordResetRequestResult, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${this.appOrigin()}/reset-password`,
    });
    if (error) {
      const mapped = mapSupabaseAuthError(error, 'تعذر إرسال رابط إعادة التعيين.');
      if (mapped.code === ErrorCode.RATE_LIMITED) return err(mapped);
      // Never reveal whether an account exists.
    }
    return ok({ devResetUrl: null });
  }

  public async resetPassword(input: { token: string; password: string }): Promise<Result<void, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    if (input.token) {
      const verified = await client.auth.verifyOtp({ token_hash: input.token, type: 'recovery' });
      if (verified.error) {
        return err(
          new AppError(ErrorCode.VALIDATION_ERROR, 'رابط إعادة التعيين غير صالح أو منتهي.', {
            details: { code: 'INVALID_TOKEN' },
          }),
        );
      }
    }
    const { error } = await client.auth.updateUser({ password: input.password });
    if (error) return err(mapSupabaseAuthError(error, 'تعذر تحديث كلمة المرور.'));
    await client.auth.signOut();
    return ok(undefined);
  }

  public async verifyEmail(token: string): Promise<Result<EmailVerificationResult, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    if (token) {
      const { error } = await client.auth.verifyOtp({ token_hash: token, type: 'email' });
      if (error) {
        return err(
          new AppError(ErrorCode.VALIDATION_ERROR, 'رابط التأكيد غير صالح أو منتهي.', {
            details: { code: 'INVALID_TOKEN' },
          }),
        );
      }
    }
    const { data } = await client.auth.getUser();
    if (!data.user) {
      return err(
        new AppError(ErrorCode.UNAUTHORIZED, 'يرجى فتح رابط التأكيد من البريد الإلكتروني.', {
          details: { code: 'UNAUTHORIZED' },
        }),
      );
    }
    return ok({
      verified: Boolean(data.user.email_confirmed_at),
      emailChanged: false,
      email: data.user.email ?? '',
    });
  }

  public async resendVerificationEmail(email?: string): Promise<Result<VerificationEmailResult, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    const target = email?.trim().toLowerCase() || (await client.auth.getUser()).data.user?.email;
    if (!target) {
      return err(
        new AppError(ErrorCode.VALIDATION_ERROR, 'يرجى إدخال البريد الإلكتروني.', {
          details: { code: 'VALIDATION_ERROR' },
        }),
      );
    }
    const { error } = await client.auth.resend({
      type: 'signup',
      email: target,
      options: { emailRedirectTo: `${this.appOrigin()}/auth/callback?next=/profile` },
    });
    if (error) {
      const mapped = mapSupabaseAuthError(error, 'تعذر إعادة إرسال رابط التأكيد.');
      if (mapped.code === ErrorCode.RATE_LIMITED) return err(mapped);
    }
    return ok({ devVerificationUrl: null });
  }

  public async changePassword(input: ChangePasswordInput): Promise<Result<void, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    const { data: userData } = await client.auth.getUser();
    const email = userData.user?.email;
    if (!email) {
      return err(AppError.unauthorized('يرجى تسجيل الدخول أولًا.'));
    }
    const reauth = await client.auth.signInWithPassword({
      email,
      password: input.currentPassword,
    });
    if (reauth.error) {
      return err(
        new AppError(ErrorCode.VALIDATION_ERROR, 'كلمة المرور الحالية غير صحيحة.', {
          details: { code: 'INVALID_CURRENT_PASSWORD' },
        }),
      );
    }
    const { error } = await client.auth.updateUser({ password: input.newPassword });
    if (error) return err(mapSupabaseAuthError(error, 'تعذر تحديث كلمة المرور.'));
    return ok(undefined);
  }

  public async requestEmailChange(input: ChangeEmailInput): Promise<Result<EmailChangeResult, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    const { data: userData } = await client.auth.getUser();
    const email = userData.user?.email;
    if (!email) return err(AppError.unauthorized('يرجى تسجيل الدخول أولًا.'));

    const reauth = await client.auth.signInWithPassword({
      email,
      password: input.currentPassword,
    });
    if (reauth.error) {
      return err(
        new AppError(ErrorCode.VALIDATION_ERROR, 'كلمة المرور الحالية غير صحيحة.', {
          details: { code: 'INVALID_CURRENT_PASSWORD' },
        }),
      );
    }
    const { error } = await client.auth.updateUser(
      { email: input.newEmail.trim().toLowerCase() },
      { emailRedirectTo: `${this.appOrigin()}/auth/callback?next=/profile` },
    );
    if (error) return err(mapSupabaseAuthError(error, 'تعذر بدء تغيير البريد الإلكتروني.'));
    return ok({ pendingEmail: input.newEmail.trim().toLowerCase(), devVerificationUrl: null });
  }

  public async updateProfile(input: UpdateProfileInput): Promise<Result<Profile, AppError>> {
    if (!this.isConfigured()) {
      return err(AppError.external('لم يتم إعداد Supabase في ملف .env بعد.'));
    }
    const client = getSupabaseClient();
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return err(AppError.unauthorized('يرجى تسجيل الدخول أولًا.'));

    const { data, error } = await client
      .from('profiles')
      .update({
        full_name: input.fullName.trim(),
        phone: input.phone?.trim() || null,
      })
      .eq('id', userData.user.id)
      .select('*')
      .maybeSingle();
    if (error) return err(mapSupabaseAuthError(error, 'تعذر تحديث الملف الشخصي.'));
    if (!data) return err(AppError.notFound('Profile'));
    return ok({ ...mapProfile(data), emailVerified: Boolean(userData.user.email_confirmed_at) });
  }

  // ---------------------------------------------------------------------------

  private isConfigured(): boolean {
    return Boolean(env.supabaseUrl && env.supabaseAnonKey);
  }

  private appOrigin(): string {
    if (typeof window !== 'undefined') return window.location.origin;
    return 'http://localhost:5173';
  }

  private async loadProfile(user: User): Promise<Result<Profile, AppError>> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    let row = data;
    if (error && error.code !== 'PGRST116') {
      return err(mapSupabaseAuthError(error, 'تعذر تحميل الملف الشخصي.'));
    }
    if (!row) {
      const ensured = await client.rpc('ensure_own_profile');
      if (ensured.error) {
        return err(mapSupabaseAuthError(ensured.error, 'تعذر إنشاء الملف الشخصي.'));
      }
      row = ensured.data as unknown as ProfileRow;
    }
    if (!row) return err(AppError.notFound('Profile'));
    return ok({
      ...mapProfile(row),
      emailVerified: Boolean(user.email_confirmed_at),
      pendingEmail: user.new_email ?? null,
    });
  }

  private toSession(
    user: User,
    accessToken: string,
    expiresAt: number | undefined,
    profile: Profile,
  ): AuthSessionDTO {
    return {
      userId: user.id,
      accessToken,
      expiresAt: expiresAt ?? null,
      profile: { ...profile, emailVerified: Boolean(user.email_confirmed_at) },
    };
  }

  private statusMessage(status: UserStatus): string {
    switch (status) {
      case UserStatus.PENDING:
        return 'هذا الحساب ما زال قيد المراجعة من إدارة المجمع.';
      case UserStatus.SUSPENDED:
        return 'هذا الحساب موقوف حاليًا. يرجى مراجعة إدارة المجمع.';
      case UserStatus.INACTIVE:
        return 'هذا الحساب غير مفعّل. يرجى التواصل مع إدارة المجمع.';
      default:
        return 'هذا الحساب غير متاح حاليًا.';
    }
  }
}

export { SupabaseAuthService as default };
