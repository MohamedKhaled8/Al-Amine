import { UserRole } from '@domain/enums';

/**
 * Demo-only role / permission catalogue.
 *
 * This file is the single source of truth for the mock dashboard: the users
 * table, the role matrix and the permission chips in the UI all read from it.
 * When the project is connected to a real backend this catalogue should be
 * replaced by the server-side RBAC tables (and nothing else in the UI changes).
 */
export const PERMISSION_LABELS = {
  dashboard: 'لوحة التحكم',
  students: 'إدارة الطلاب',
  teachers: 'إدارة المعلمين',
  attendance: 'الحضور والمتابعة',
  finance: 'الاشتراكات والمدفوعات',
  library: 'المكتبة الصوتية',
  reports: 'التقارير والإحصاءات',
  portal: 'بوابة الأولياء',
  users: 'إدارة المستخدمين',
  roles: 'الأدوار والصلاحيات',
  audit: 'سجل الدخول والعمليات',
  profile: 'الملف الشخصي',
} as const;

export type PermissionKey = keyof typeof PERMISSION_LABELS;

export interface RoleDefinition {
  readonly role: UserRole;
  readonly label: string;
  readonly description: string;
  readonly tone: 'green' | 'gold' | 'blue' | 'muted';
  readonly permissions: readonly PermissionKey[];
}

const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as PermissionKey[];

export const ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    role: UserRole.SUPER_ADMIN,
    label: 'المدير الأعلى',
    description: 'صلاحية كاملة على النظام، بما في ذلك الأدوار والصلاحيات وسجل العمليات.',
    tone: 'gold',
    permissions: ALL_PERMISSIONS,
  },
  {
    role: UserRole.ADMIN,
    label: 'مدير المجمع',
    description: 'إدارة الطلاب والمعلمين والحضور والمالية والمستخدمين.',
    tone: 'green',
    permissions: [
      'dashboard',
      'students',
      'teachers',
      'attendance',
      'finance',
      'library',
      'reports',
      'portal',
      'users',
      'audit',
      'profile',
    ],
  },
  {
    role: UserRole.SUPERVISOR,
    label: 'مشرف تعليمي',
    description: 'متابعة الحلقات والحضور والتقارير دون صلاحية مالية أو إدارة مستخدمين.',
    tone: 'blue',
    permissions: ['dashboard', 'students', 'teachers', 'attendance', 'library', 'reports', 'portal', 'profile'],
  },
  {
    role: UserRole.TEACHER,
    label: 'معلم / مقرئ',
    description: 'إدارة حلقته: طلابه، حضورهم، ومكتبته الصوتية.',
    tone: 'green',
    permissions: ['dashboard', 'students', 'attendance', 'library', 'profile'],
  },
  {
    role: UserRole.STUDENT,
    label: 'طالب',
    description: 'الوصول إلى بوابته الشخصية ومكتبته الصوتية فقط.',
    tone: 'muted',
    permissions: ['dashboard', 'library', 'portal', 'profile'],
  },
];

export const ROLE_LABEL: Record<UserRole, string> = ROLE_DEFINITIONS.reduce(
  (acc, def) => ({ ...acc, [def.role]: def.label }),
  {} as Record<UserRole, string>,
);

export const PERMISSIONS_BY_ROLE: Record<UserRole, readonly PermissionKey[]> = ROLE_DEFINITIONS.reduce(
  (acc, def) => ({ ...acc, [def.role]: def.permissions }),
  {} as Record<UserRole, readonly PermissionKey[]>,
);

export function permissionLabel(key: string): string {
  return (PERMISSION_LABELS as Record<string, string>)[key] ?? key;
}
