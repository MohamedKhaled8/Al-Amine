import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { AttendanceRecord, AttendanceSession } from '@domain/entities/Attendance';
import { AttendanceStatus } from '@domain/enums';
import {
  CreateAttendanceSessionInput,
  IAttendanceRepository,
  UpsertAttendanceRecordInput,
} from '@domain/repositories/IAttendanceRepository';
import { TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const mapSessionRow = (row: TableRow<'attendance_sessions'>): AttendanceSession => ({
  id: row.id,
  groupId: row.group_id,
  sessionDate: row.session_date,
  title: row.title,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapRecordRow = (row: TableRow<'attendance_records'>): AttendanceRecord => ({
  id: row.id,
  sessionId: row.session_id,
  studentId: row.student_id,
  status: row.status as AttendanceStatus,
  checkInAt: row.check_in_at,
  checkOutAt: row.check_out_at,
  notes: row.notes,
  recordedBy: row.recorded_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SupabaseAttendanceRepository implements IAttendanceRepository {
  public async listSessionsByGroup(
    groupId: string,
  ): Promise<Result<readonly AttendanceSession[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('attendance_sessions')
      .select('*')
      .eq('group_id', groupId)
      .order('session_date', { ascending: false });

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapSessionRow));
  }

  public async createSession(
    input: CreateAttendanceSessionInput,
  ): Promise<Result<AttendanceSession, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('attendance_sessions')
      .insert({
        group_id: input.groupId,
        session_date: input.sessionDate,
        title: input.title ?? null,
        starts_at: input.startsAt ?? null,
        ends_at: input.endsAt ?? null,
        created_by: input.createdBy ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapSessionRow(data));
  }

  public async listRecordsBySession(
    sessionId: string,
  ): Promise<Result<readonly AttendanceRecord[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('attendance_records')
      .select('*')
      .eq('session_id', sessionId);

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapRecordRow));
  }

  public async upsertRecord(
    input: UpsertAttendanceRecordInput,
  ): Promise<Result<AttendanceRecord, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('attendance_records')
      .upsert(
        {
          session_id: input.sessionId,
          student_id: input.studentId,
          status: input.status,
          check_in_at: input.checkInAt ?? null,
          check_out_at: input.checkOutAt ?? null,
          notes: input.notes ?? null,
          recorded_by: input.recordedBy,
        },
        { onConflict: 'session_id,student_id' },
      )
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapRecordRow(data));
  }
}
