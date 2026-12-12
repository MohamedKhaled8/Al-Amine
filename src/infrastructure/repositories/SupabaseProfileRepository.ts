import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { Profile } from '@domain/entities/Profile';
import { UserRole, UserStatus } from '@domain/enums';
import {
  IProfileRepository,
  ProfileFilter,
  UpdateProfileInput,
} from '@domain/repositories/IProfileRepository';
import { TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const mapProfileRow = (row: TableRow<'profiles'>): Profile => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  role: row.role as UserRole,
  status: row.status as UserStatus,
  phone: row.phone,
  avatarUrl: row.avatar_url,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SupabaseProfileRepository implements IProfileRepository {
  public async getById(id: string): Promise<Result<Profile, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapProfileRow(data));
  }

  public async list(filter?: ProfileFilter): Promise<Result<readonly Profile[], AppError>> {
    let query = getSupabaseClient().from('profiles').select('*');

    if (filter?.role) query = query.eq('role', filter.role);
    if (filter?.status) query = query.eq('status', filter.status);
    if (filter?.search) query = query.ilike('full_name', `%${filter.search}%`);

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapProfileRow));
  }

  public async update(
    id: string,
    input: UpdateProfileInput,
  ): Promise<Result<Profile, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('profiles')
      .update({
        ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapProfileRow(data));
  }
}
