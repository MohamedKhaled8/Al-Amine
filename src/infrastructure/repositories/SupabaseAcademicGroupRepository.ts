import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { AcademicGroup, GroupMember } from '@domain/entities/AcademicGroup';
import { GroupMemberRole } from '@domain/enums';
import {
  AddGroupMemberInput,
  CreateAcademicGroupInput,
  IAcademicGroupRepository,
} from '@domain/repositories/IAcademicGroupRepository';
import { TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const mapGroupRow = (row: TableRow<'academic_groups'>): AcademicGroup => ({
  id: row.id,
  name: row.name,
  code: row.code,
  description: row.description,
  academicYear: row.academic_year,
  isActive: row.is_active,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapMemberRow = (row: TableRow<'group_members'>): GroupMember => ({
  id: row.id,
  groupId: row.group_id,
  profileId: row.profile_id,
  memberRole: row.member_role as GroupMemberRole,
  joinedAt: row.joined_at,
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SupabaseAcademicGroupRepository implements IAcademicGroupRepository {
  public async getById(id: string): Promise<Result<AcademicGroup, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('academic_groups')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapGroupRow(data));
  }

  public async listActive(): Promise<Result<readonly AcademicGroup[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('academic_groups')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapGroupRow));
  }

  public async create(
    input: CreateAcademicGroupInput,
  ): Promise<Result<AcademicGroup, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('academic_groups')
      .insert({
        name: input.name,
        code: input.code ?? null,
        description: input.description ?? null,
        academic_year: input.academicYear,
        created_by: input.createdBy ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapGroupRow(data));
  }

  public async listMembers(
    groupId: string,
  ): Promise<Result<readonly GroupMember[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('group_members')
      .select('*')
      .eq('group_id', groupId)
      .eq('is_active', true);

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapMemberRow));
  }

  public async addMember(
    input: AddGroupMemberInput,
  ): Promise<Result<GroupMember, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('group_members')
      .insert({
        group_id: input.groupId,
        profile_id: input.profileId,
        member_role: input.memberRole,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapMemberRow(data));
  }

  public async removeMember(
    groupId: string,
    profileId: string,
  ): Promise<Result<void, AppError>> {
    const { error } = await getSupabaseClient()
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('profile_id', profileId);

    if (error) return err(mapPostgrestError(error));
    return ok(undefined);
  }
}
