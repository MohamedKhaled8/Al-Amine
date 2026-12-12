import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { AuditLog } from '../entities/AuditLog';

export interface CreateAuditLogInput {
  readonly actorId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId?: string | null;
  readonly oldValues?: Readonly<Record<string, unknown>> | null;
  readonly newValues?: Readonly<Record<string, unknown>> | null;
  readonly userAgent?: string | null;
}

export interface IAuditLogRepository {
  record(input: CreateAuditLogInput): Promise<Result<AuditLog, AppError>>;
  listRecent(limit?: number): Promise<Result<readonly AuditLog[], AppError>>;
}
