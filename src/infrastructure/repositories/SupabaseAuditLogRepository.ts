import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { AuditLog } from '@domain/entities/AuditLog';
import {
  CreateAuditLogInput,
  IAuditLogRepository,
} from '@domain/repositories/IAuditLogRepository';
import { Json, TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const toRecordOrNull = (val: Json | null): Readonly<Record<string, unknown>> | null =>
  val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;

const mapAuditLogRow = (row: TableRow<'audit_logs'>): AuditLog => ({
  id: row.id,
  actorId: row.actor_id,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  oldValues: toRecordOrNull(row.old_values),
  newValues: toRecordOrNull(row.new_values),
  ipAddress: row.ip_address,
  userAgent: row.user_agent,
  createdAt: row.created_at,
});

export class SupabaseAuditLogRepository implements IAuditLogRepository {
  public async record(
    input: CreateAuditLogInput,
  ): Promise<Result<AuditLog, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('audit_logs')
      .insert({
        actor_id: input.actorId,
        action: input.action,
        entity_type: input.entityType,
        entity_id: input.entityId ?? null,
        old_values: (input.oldValues ?? null) as Json | null,
        new_values: (input.newValues ?? null) as Json | null,
        user_agent: input.userAgent ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapAuditLogRow(data));
  }

  public async listRecent(limit = 50): Promise<Result<readonly AuditLog[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapAuditLogRow));
  }
}
