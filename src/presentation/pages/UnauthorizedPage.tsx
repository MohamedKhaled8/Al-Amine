import { Link } from 'react-router-dom';
import { Home, LogIn, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { homePathForRole } from '@infrastructure/auth/provider';
import { BrandLockup } from '@presentation/components/Brand';
import { Btn } from '@presentation/components/UI';

export default function UnauthorizedPage() {
  const { isAuthenticated, profile } = useAuthStore();

  return (
    <div
      dir="rtl"
      className="surface-ivory flex min-h-dvh items-center justify-center px-4 py-10 text-[#332D24]"
    >
      <div className="card-ornate w-full max-w-md px-7 py-9 text-center rise">
        <div className="relative z-10 flex flex-col items-center gap-4">
          <BrandLockup size={44} tone="dark" />
          <span className="rounded-full border border-[#A8442F]/25 bg-[#A8442F]/10 p-3 text-[#A8442F]">
            <ShieldAlert className="h-7 w-7" strokeWidth={1.6} />
          </span>
          <div>
            <h1 className="font-display text-xl font-bold text-[#0B4F3A]">
              {isAuthenticated ? 'لا تملك صلاحية الوصول' : 'الصفحة غير متاحة'}
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#6E6453]">
              {isAuthenticated
                ? 'هذه الصفحة تتطلب صلاحيات لا تتوفر في حسابك الحالي. تواصل مع إدارة المجمع إذا كنت تعتقد أن ذلك خطأ.'
                : 'يرجى تسجيل الدخول للوصول إلى هذه الصفحة، أو العودة إلى الصفحة الرئيسية.'}
            </p>
          </div>
          <div className="mt-2 flex w-full flex-col gap-2.5">
            {isAuthenticated ? (
              <Btn as={Link} to={homePathForRole(profile?.role)} className="w-full">
                <Home className="h-4 w-4" />
                <span>العودة إلى لوحة التحكم</span>
              </Btn>
            ) : (
              <Btn as={Link} to="/login" className="w-full">
                <LogIn className="h-4 w-4" />
                <span>تسجيل الدخول</span>
              </Btn>
            )}
            <Link
              to="/student-home"
              className="text-[12px] font-medium text-[#6E6453] hover:text-[#0B4F3A] hover:underline"
            >
              الرئيسية العامة للمجمع
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
