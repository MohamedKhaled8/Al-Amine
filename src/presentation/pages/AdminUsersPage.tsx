import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw, Search, ShieldCheck, UserCog, Users } from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import type { AdminUser } from '@application/services/IAuthService';
import { UserRole, UserStatus } from '@domain/enums';
import { adminService, authProvider } from '@infrastructure/auth/provider';
import { ROLE_LABEL } from '@infrastructure/mock/mockRoles';
import {
  Avatar,
  Badge,
  Btn,
  Card,
  EmptyState,
  Input,
  PageHeader,
  SectionTitle,
  Select,
} from '@presentation/components/UI';

const STATUS_LABEL: Record<string, string> = {
  [UserStatus.ACTIVE]: 'نشط',
  [UserStatus.INACTIVE]: 'غير مفعّل',
  [UserStatus.PENDING]: 'قيد المراجعة',
  [UserStatus.SUSPENDED]: 'موقوف',
};

const STATUS_TONE: Record<string, 'green' | 'gold' | 'red' | 'muted'> = {
  [UserStatus.ACTIVE]: 'green',
  [UserStatus.INACTIVE]: 'muted',
  [UserStatus.PENDING]: 'gold',
  [UserStatus.SUSPENDED]: 'red',
};

const ROLE_OPTIONS = Object.values(UserRole);
const STATUS_OPTIONS = Object.values(UserStatus);

export default function AdminUsersPage() {
  const current = useAuthStore((s) => s.profile);
  const [users, setUsers] = useState<readonly AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await adminService.listUsers();
    setLoading(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setUsers(result.value);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (user) =>
        user.fullName.toLowerCase().includes(q) ||
        (user.email ?? '').toLowerCase().includes(q) ||
        user.role.includes(q),
    );
  }, [query, users]);

  const changeRole = async (user: AdminUser, role: string) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    const result = await adminService.setUserRole(user.id, role);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setUsers((rows) =>
      rows.map((row) => (row.id === user.id ? { ...row, role: role as UserRole } : row)),
    );
    setNotice(`تم تحديث دور ${user.fullName} إلى «${ROLE_LABEL[role as UserRole] ?? role}».`);
  };

  const changeStatus = async (user: AdminUser, status: string) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    const result = await adminService.setUserStatus(user.id, status);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setUsers((rows) =>
      rows.map((row) => (row.id === user.id ? { ...row, status: status as UserStatus } : row)),
    );
    setNotice(`تم تحديث حالة ${user.fullName} إلى «${STATUS_LABEL[status] ?? status}».`);
  };

  return (
    <>
      <PageHeader
        eyebrow="إدارة الوصول"
        title="المستخدمون والصلاحيات"
        subtitle="تُنفَّذ كل عمليات تغيير الأدوار والحالات في الخادم، مع منع تعديل الحساب الشخصي أو إزالة آخر مدير."
        actions={
          <Btn variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </Btn>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryTile icon={Users} label="إجمالي المستخدمين" value={users.length} />
        <SummaryTile
          icon={ShieldCheck}
          label="الحسابات الإدارية"
          value={users.filter((u) => u.role === UserRole.ADMIN || u.role === UserRole.SUPER_ADMIN).length}
        />
        <SummaryTile
          icon={UserCog}
          label="الحسابات النشطة"
          value={users.filter((u) => u.status === UserStatus.ACTIVE).length}
        />
      </div>

      <Card>
        <div className="relative z-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle
              title="قائمة المستخدمين"
              subtitle="تعديل الدور أو الحالة يسري فورًا على الجلسات الجديدة."
              className="mb-0"
            />
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9A8F7C]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث بالاسم أو البريد…"
                className="pr-9"
              />
            </div>
          </div>

          {authProvider.isDemo && (
            <div className="mt-3 rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#8A6C2C]">
              إدارة المستخدمين غير متاحة في وضع العرض التجريبي. يتم تنفيذها عبر الخادم في وضعي
              Supabase أو المصادقة المحلية.
            </div>
          )}

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3 py-2.5 text-[11.5px] text-[#A8442F]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mt-3 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3 py-2.5 text-[11.5px] text-[#14654E]">
              {notice}
            </div>
          )}

          <div className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-[12px] text-[#6E6453]">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#C6A35D]/35 border-t-[#0B4F3A]" />
                جارٍ تحميل المستخدمين…
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={Users}
                title="لا يوجد مستخدمون مطابقون"
                note="جرّب كلمة بحث أخرى أو حدّث القائمة."
              />
            ) : (
              <div className="-mx-1 w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[720px] border-separate border-spacing-y-1.5 text-right">
                  <thead>
                    <tr className="text-[10.5px] uppercase tracking-wide text-[#9A8F7C]">
                      <th className="px-2 py-1 font-medium">المستخدم</th>
                      <th className="px-2 py-1 font-medium">الدور</th>
                      <th className="px-2 py-1 font-medium">الحالة</th>
                      <th className="px-2 py-1 font-medium">آخر دخول</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((user) => {
                      const isSelf = current?.id === user.id;
                      const protectedSuper =
                        user.role === UserRole.SUPER_ADMIN && current?.role !== UserRole.SUPER_ADMIN;
                      const disabled = isSelf || protectedSuper || busyId === user.id;
                      return (
                        <tr key={user.id} className="bg-[#FFFDF7]/80">
                          <td className="rounded-r-xl border-y border-r border-[#C6A35D]/25 px-2.5 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={user.fullName} size={34} />
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-[#0B4F3A]">
                                  {user.fullName}
                                  {isSelf && (
                                    <span className="ms-1.5 rounded-full bg-[#C6A35D]/20 px-1.5 py-0.5 text-[9px] font-medium text-[#8A6C2C]">
                                      أنت
                                    </span>
                                  )}
                                </p>
                                <p dir="ltr" className="truncate text-[10.5px] text-[#6E6453]">
                                  {user.email || '—'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="border-y border-[#C6A35D]/25 px-2.5 py-2.5">
                            <Select
                              value={user.role}
                              disabled={disabled}
                              onChange={(e) => void changeRole(user, e.target.value)}
                              className="min-w-[130px] py-1.5 text-[11.5px] disabled:opacity-60"
                              aria-label={`دور ${user.fullName}`}
                            >
                              {ROLE_OPTIONS.map((role) => (
                                <option key={role} value={role}>
                                  {ROLE_LABEL[role]}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="border-y border-[#C6A35D]/25 px-2.5 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <Badge tone={STATUS_TONE[user.status] ?? 'muted'}>
                                {STATUS_LABEL[user.status] ?? user.status}
                              </Badge>
                              <Select
                                value={user.status}
                                disabled={disabled}
                                onChange={(e) => void changeStatus(user, e.target.value)}
                                className="min-w-[110px] py-1.5 text-[11.5px] disabled:opacity-60"
                                aria-label={`حالة ${user.fullName}`}
                              >
                                {STATUS_OPTIONS.map((status) => (
                                  <option key={status} value={status}>
                                    {STATUS_LABEL[status]}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </td>
                          <td className="rounded-l-xl border-y border-l border-[#C6A35D]/25 px-2.5 py-2.5 text-[11px] text-[#6E6453]">
                            {user.lastLoginAt ? formatDate(user.lastLoginAt) : 'لم يدخل بعد'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}

function SummaryTile({
  icon: Icon,
  label,
  value,
}: {
  readonly icon: typeof Users;
  readonly label: string;
  readonly value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#C6A35D]/35 bg-[#FFFDF7]/85 px-3.5 py-3">
      <span className="rounded-lg border border-[#C6A35D]/30 bg-gradient-to-bl from-[#E8D6A8]/70 to-[#C6A35D]/25 p-2 text-[#8A6C2C]">
        <Icon className="h-4 w-4" strokeWidth={1.7} />
      </span>
      <div>
        <p className="text-[10.5px] text-[#6E6453]">{label}</p>
        <p className="font-display text-lg font-bold text-[#0B4F3A]">{value}</p>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
