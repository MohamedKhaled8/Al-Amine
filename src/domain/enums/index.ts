export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  SUPERVISOR = 'supervisor',
  TEACHER = 'teacher',
  STUDENT = 'student',
}

export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  PENDING = 'pending',
}

export enum GroupMemberRole {
  TEACHER = 'teacher',
  STUDENT = 'student',
}

export enum AttendanceStatus {
  PRESENT = 'present',
  ABSENT = 'absent',
  LATE = 'late',
  EXCUSED = 'excused',
}

export enum EvaluationPeriod {
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
}

export enum EvaluationTarget {
  STUDENT = 'student',
  TEACHER = 'teacher',
}

export enum MediaAssetType {
  IMAGE = 'image',
  AUDIO = 'audio',
  VIDEO = 'video',
}

export type MediaProviderName =
  | 'cloudinary'
  | 'external_url'
  | 'supabase'
  | (string & {});
