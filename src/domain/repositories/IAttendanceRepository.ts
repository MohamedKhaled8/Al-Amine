import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { AttendanceRecord, AttendanceSession } from '../entities/Attendance';
import { AttendanceStatus } from '../enums';

export interface CreateAttendanceSessionInput {
  readonly groupId: string;
  readonly sessionDate: string;
  readonly title?: string | null;
  readonly startsAt?: string | null;
  readonly endsAt?: string | null;
  readonly createdBy?: string | null;
}

export interface UpsertAttendanceRecordInput {
  readonly sessionId: string;
  readonly studentId: string;
  readonly status: AttendanceStatus;
  readonly checkInAt?: string | null;
  readonly checkOutAt?: string | null;
  readonly notes?: string | null;
  readonly recordedBy: string;
}

export interface IAttendanceRepository {
  listSessionsByGroup(groupId: string): Promise<Result<readonly AttendanceSession[], AppError>>;
  createSession(input: CreateAttendanceSessionInput): Promise<Result<AttendanceSession, AppError>>;
  listRecordsBySession(sessionId: string): Promise<Result<readonly AttendanceRecord[], AppError>>;
  upsertRecord(input: UpsertAttendanceRecordInput): Promise<Result<AttendanceRecord, AppError>>;
}
