import { AttendanceStatus } from '../enums';

export interface AttendanceSession {
  readonly id: string;
  readonly groupId: string;
  readonly sessionDate: string;
  readonly title: string | null;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly createdBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AttendanceRecord {
  readonly id: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly status: AttendanceStatus;
  readonly checkInAt: string | null;
  readonly checkOutAt: string | null;
  readonly notes: string | null;
  readonly recordedBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}
