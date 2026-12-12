import { IAdminService, IAuthService, AuthProviderInfo } from '@application/services/IAuthService';

import { env } from '../config/env';
import { MockAuthService } from '../mock/MockAuthService';
import { SupabaseAuthService } from '../supabase/SupabaseAuthService';
import { LocalAdminService, SupabaseAdminService } from './AdminServices';
import { LocalAuthService } from './LocalAuthService';

export type AuthProviderId = 'supabase' | 'local' | 'demo';

/**
 * Provider resolution:
 *   explicit VITE_AUTH_PROVIDER wins (supabase | local | demo)
 *   otherwise Supabase when URL + anon key are configured
 *   otherwise the secure local backend.
 *
 * The old plaintext demo accounts are only used when explicitly requested.
 */
export function resolveAuthProvider(): AuthProviderId {
  const explicit = env.authProvider;
  if (explicit === 'demo' || explicit === 'supabase' || explicit === 'local') return explicit;
  if (env.supabaseUrl && env.supabaseAnonKey) return 'supabase';
  return 'local';
}

const providerId = resolveAuthProvider();

export const authService: IAuthService =
  providerId === 'supabase'
    ? new SupabaseAuthService()
    : providerId === 'demo'
      ? new MockAuthService()
      : new LocalAuthService();

export const adminService: IAdminService =
  providerId === 'supabase' ? new SupabaseAdminService() : new LocalAdminService();

export const authProvider: AuthProviderInfo = authService.provider;

export const isDemoMode = authProvider.isDemo;

export const homePathForRole = (role?: string | null): string => {
  if (!role) return '/login';
  return role === 'student' ? '/student-home' : '/';
};
