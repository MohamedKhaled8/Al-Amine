import { UserRole } from '@domain/enums';

import { PERMISSIONS_BY_ROLE, type PermissionKey } from './mockRoles';

/**
 * Demo accounts. Nothing here touches a real database — the mock auth service
 * compares the credentials in this list and the dashboard renders these rows.
 *
 * Accounts flagged with `demo: true` are the documented demo logins that are
 * shown on the sign-in screen (see also DEMO-CREDENTIALS.md).
 */
export interface MockUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
  readonly role: UserRole;
  readonly status: 'active' | 'inactive' | 'pending' | 'suspended';
  readonly phone: string;
  readonly guardianPhone?: string;
  readonly halaqa: string;
  readonly accountType: 'staff' | 'teacher' | 'student' | 'guardian';
  readonly joined: string;
  readonly lastLogin: string;
  readonly loginCount: number;
  readonly twoFactor: boolean;
  readonly demo: boolean;
  readonly permissions: readonly PermissionKey[];
}

type UserSeed = Omit<MockUser, 'permissions'>;

const USERS: readonly UserSeed[] = [
  {
    id: 'usr-super',
    fullName: 'عبدالله بن سعيد الغامدي',
    email: 'super@alamin.edu',
    password: 'SuperAdmin@2026',
    role: UserRole.SUPER_ADMIN,
    status: 'active',
    phone: '0551120044',
    halaqa: 'إدارة المجمع',
    accountType: 'staff',
    joined: '2021-02-14',
    lastLogin: '2026-12-07T06:42:00',
    loginCount: 486,
    twoFactor: true,
    demo: true,
  },
  {
    id: 'usr-admin',
    fullName: 'محمد بن فهد العتيبي',
    email: 'admin@alamin.edu',
    password: 'Admin@2026',
    role: UserRole.ADMIN,
    status: 'active',
    phone: '0553247719',
    halaqa: 'إدارة المجمع',
    accountType: 'staff',
    joined: '2021-04-02',
    lastLogin: '2026-12-07T07:10:00',
    loginCount: 612,
    twoFactor: true,
    demo: true,
  },
  {
    id: 'usr-supervisor',
    fullName: 'خالد بن إبراهيم الشهري',
    email: 'supervisor@alamin.edu',
    password: 'Super@2026',
    role: UserRole.SUPERVISOR,
    status: 'active',
    phone: '0561773305',
    halaqa: 'الحلقات الصباحية',
    accountType: 'staff',
    joined: '2022-01-09',
    lastLogin: '2026-12-06T20:18:00',
    loginCount: 274,
    twoFactor: false,
    demo: true,
  },
  {
    id: 'usr-teacher',
    fullName: 'عبدالرحمن بن سالم العمري',
    email: 'teacher@alamin.edu',
    password: 'Teacher@2026',
    role: UserRole.TEACHER,
    status: 'active',
    phone: '0509338821',
    halaqa: 'حلقة النور',
    accountType: 'teacher',
    joined: '2021-03-01',
    lastLogin: '2026-12-07T05:55:00',
    loginCount: 198,
    twoFactor: false,
    demo: true,
  },
  {
    id: 'usr-student',
    fullName: 'سعود بن راشد الحارثي',
    email: 'student@alamin.edu',
    password: 'Student@2026',
    role: UserRole.STUDENT,
    status: 'active',
    phone: '0537712904',
    halaqa: 'حلقة النور',
    accountType: 'student',
    joined: '2024-09-12',
    lastLogin: '2026-12-05T18:31:00',
    loginCount: 63,
    twoFactor: false,
    demo: true,
  },
  {
    id: 'usr-teacher-2',
    fullName: 'فاطمة بنت عبدالله القحطاني',
    email: 'fatimah@alamin.edu',
    password: 'Fatimah@2026',
    role: UserRole.TEACHER,
    status: 'active',
    phone: '0558024413',
    halaqa: 'حلقة البيان',
    accountType: 'teacher',
    joined: '2022-08-21',
    lastLogin: '2026-12-06T16:04:00',
    loginCount: 142,
    twoFactor: true,
    demo: false,
  },
  {
    id: 'usr-teacher-3',
    fullName: 'أحمد بن يوسف الدوسري',
    email: 'ahmad.d@alamin.edu',
    password: 'Ahmad@2026',
    role: UserRole.TEACHER,
    status: 'active',
    phone: '0502147763',
    halaqa: 'حلقة الفرقان',
    accountType: 'teacher',
    joined: '2023-02-05',
    lastLogin: '2026-12-04T21:47:00',
    loginCount: 97,
    twoFactor: false,
    demo: false,
  },
  {
    id: 'usr-supervisor-2',
    fullName: 'نورة بنت صالح المطيري',
    email: 'nourah@alamin.edu',
    password: 'Nourah@2026',
    role: UserRole.SUPERVISOR,
    status: 'inactive',
    phone: '0544900286',
    halaqa: 'الحلقات المسائية',
    accountType: 'staff',
    joined: '2023-05-18',
    lastLogin: '2026-11-19T09:12:00',
    loginCount: 58,
    twoFactor: false,
    demo: false,
  },
  {
    id: 'usr-guardian',
    fullName: 'عادل بن حميد الحمد',
    email: 'guardian@alamin.edu',
    password: 'Guardian@2026',
    role: UserRole.STUDENT,
    status: 'active',
    phone: '0566301877',
    halaqa: 'بوابة الأولياء',
    accountType: 'guardian',
    joined: '2025-01-27',
    lastLogin: '2026-12-03T13:22:00',
    loginCount: 31,
    twoFactor: false,
    demo: false,
  },
  {
    id: 'usr-student-2',
    fullName: 'ريم بنت ناصر الزهراني',
    email: 'reem@alamin.edu',
    password: 'Reem@2026',
    role: UserRole.STUDENT,
    status: 'active',
    phone: '0533009921',
    halaqa: 'حلقة البيان',
    accountType: 'student',
    joined: '2025-02-16',
    lastLogin: '2026-12-06T22:10:00',
    loginCount: 47,
    twoFactor: false,
    demo: false,
  },
  {
    id: 'usr-student-3',
    fullName: 'يوسف بن ماجد السبيعي',
    email: 'yousef@alamin.edu',
    password: 'Yousef@2026',
    role: UserRole.STUDENT,
    status: 'pending',
    phone: '0551440093',
    halaqa: 'حلقة الإحسان',
    accountType: 'student',
    joined: '2026-12-01',
    lastLogin: '',
    loginCount: 0,
    twoFactor: false,
    demo: false,
  },
  {
    id: 'usr-admin-2',
    fullName: 'سارة بنت عمر البلوي',
    email: 'sarah.b@alamin.edu',
    password: 'Sarah@2026',
    role: UserRole.ADMIN,
    status: 'active',
    phone: '0508771234',
    halaqa: 'إدارة المجمع',
    accountType: 'staff',
    joined: '2024-03-11',
    lastLogin: '2026-12-07T08:03:00',
    loginCount: 219,
    twoFactor: true,
    demo: false,
  },
  {
    id: 'usr-teacher-4',
    fullName: 'ماجد بن عبدالعزيز العنزي',
    email: 'majed@alamin.edu',
    password: 'Majed@2026',
    role: UserRole.TEACHER,
    status: 'suspended',
    phone: '0598123007',
    halaqa: 'حلقة الهدى',
    accountType: 'teacher',
    joined: '2023-09-30',
    lastLogin: '2026-10-28T11:36:00',
    loginCount: 76,
    twoFactor: false,
    demo: false,
  },
];

export const MOCK_USERS: readonly MockUser[] = USERS.map((user) => ({
  ...user,
  permissions: PERMISSIONS_BY_ROLE[user.role] ?? [],
}));

export interface DemoAccount {
  readonly role: UserRole;
  readonly label: string;
  readonly email: string;
  readonly password: string;
  readonly fullName: string;
  readonly note: string;
}

const DEMO_NOTES: Record<string, string> = {
  'admin@alamin.edu': 'كل الصلاحيات التشغيلية: الطلاب، المعلمون، الحضور، المالية، والمستخدمون.',
  'super@alamin.edu': 'صلاحية كاملة على النظام بما في ذلك الأدوار والصلاحيات وسجل العمليات.',
  'supervisor@alamin.edu': 'متابعة الحلقات والحضور والتقارير دون الوصول للمالية أو المستخدمين.',
  'teacher@alamin.edu': 'عرض حلقة النور، تسجيل الحضور، والوصول إلى المكتبة الصوتية.',
  'student@alamin.edu': 'بوابة الطالب: الحضور، الاشتراك، والمكتبة الصوتية.',
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = MOCK_USERS.filter((user) => user.demo).map((user) => ({
  role: user.role,
  label: user.fullName,
  email: user.email,
  password: user.password,
  fullName: user.fullName,
  note: DEMO_NOTES[user.email] ?? '',
}));

export function findMockUserByEmail(email: string): MockUser | undefined {
  const normalized = email.trim().toLowerCase();
  return MOCK_USERS.find((user) => user.email.toLowerCase() === normalized);
}
