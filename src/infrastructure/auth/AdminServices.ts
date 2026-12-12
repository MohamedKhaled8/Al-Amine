import { AdminUser, IAdminService } from '@application/services/IAuthService';
import { AppError, ErrorCode } from '@domain/common/AppError';
import { err, ok, Result } from '@domain/common/Result';
import { Profile } from '@domain/entities/Profile';
import { Database } from '@/types/database.types';

import { getSupabaseClient } from '../supabase/supabaseClient';
import { authApiRequest, mapAuthApiError } from './authApi';
import { env } from '../config/env';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type UserRoleDb = Database['public']['Enums']['user_role'];
type UserStatusDb = Database['public']['Enums']['user_status'];

export class LocalAdminService implements IAdminService {
  public async listUsers(): Promise<Result<readonly AdminUser[], AppError>> {
    try {
      const payload = await authApiRequest<{ users: AdminUser[] }>('/admin/users');
      return ok(payload.users);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async setUserRole(userId: string, role: string): Promise<Result<void, AppError>> {
    try {
      await authApiRequest(`/admin/users/${encodeURIComponent(userId)}/role`, {
        method: 'PATCH',
        body: { role },
      });
      return ok(undefined);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }

  public async setUserStatus(userId: string, status: string): Promise<Result<void, AppError>> {
    try {
      await authApiRequest(`/admin/users/${encodeURIComponent(userId)}/status`, {
        method: 'PATCH',
        body: { status },
      });
      return ok(undefined);
    } catch (error) {
      return err(mapAuthApiError(error));
    }
  }
}

export class SupabaseAdminService implements IAdminService {
  public async listUsers(): Promise<Result<readonly AdminUser[], AppError>> {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      return err(AppError.external('لم يتم إعداد Supabase بعد.'));
    }
    const { data, error } = await getSupabaseClient().rpc('admin_list_users');
    if (error) return err(mapAdminError(error.message));
    const rows = (data ?? []) as unknown as ProfileRow[];
    return ok(
      rows.map((row) => ({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        role: row.role as Profile['role'],
        status: row.status as Profile['status'],
        phone: row.phone,
        avatarUrl: row.avatar_url,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        emailVerified: true,
      })),
    );
  }

  public async setUserRole(userId: string, role: string): Promise<Result<void, AppError>> {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      return err(AppError.external('لم يتم إعداد Supabase بعد.'));
    }
    const { error } = await getSupabaseClient().rpc('admin_set_user_role', {
      target_id: userId,
      new_role: role as UserRoleDb,
    });
    if (error) return err(mapAdminError(error.message));
    return ok(undefined);
  }

  public async setUserStatus(userId: string, status: string): Promise<Result<void, AppError>> {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      return err(AppError.external('لم يتم إعداد Supabase بعد.'));
    }
    const { error } = await getSupabaseClient().rpc('admin_set_user_status', {
      target_id: userId,
      new_status: status as UserStatusDb,
    });
    if (error) return err(mapAdminError(error.message));
    return ok(undefined);
  }
}

function mapAdminError(message: string): AppError {
  const text = message.toLowerCase();
  if (
    text.includes('admin_required') ||
    text.includes('super_admin') ||
    text.includes('42501') ||
    text.includes('permission') ||
    text.includes('صلاحيات')
  ) {
    return new AppError(ErrorCode.FORBIDDEN, 'هذه العملية تتطلب صلاحيات إدارية.', {
      details: { code: 'FORBIDDEN' },
    });
  }
  if (text.includes('last_admin_protected') || text.includes('last admin') || text.includes('آخر حساب')) {
    return new AppError(ErrorCode.CONFLICT, 'لا يمكن إزالة آخر حساب إداري من النظام.', {
      details: { code: 'LAST_ADMIN' },
    });
  }
  if (
    text.includes('cannot_change_own') ||
    text.includes('cannot change their own') ||
    text.includes('self')
  ) {
    return new AppError(ErrorCode.FORBIDDEN, 'لا يمكنك تعديل دورك أو صلاحياتك بنفسك.', {
      details: { code: 'CANNOT_MODIFY_SELF' },
    });
  }
  if (text.includes('target_not_found')) {
    return new AppError(ErrorCode.NOT_FOUND, 'لم يتم العثور على المستخدم المطلوب.');
  }
  return AppError.external(message || 'تعذر إكمال العملية الإدارية.');
}
