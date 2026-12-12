import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuthStore } from '@application/state/useAuthStore';
import { UserRole } from '@domain/enums';
import { homePathForRole } from '@infrastructure/auth/provider';
import { AuthLoading } from '@presentation/components/AuthLoading';

export interface RequireAuthProps {
  readonly children?: ReactNode;
}

/** Blocks unauthenticated users and remembers where they wanted to go. */
export function RequireAuth({ children }: RequireAuthProps) {
  const { initialized, isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (!initialized) return <AuthLoading />;
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }
  return children ? <>{children}</> : <Outlet />;
}

export interface RequireRoleProps {
  readonly allowedRoles?: readonly UserRole[];
  readonly permission?: string;
  readonly children?: ReactNode;
}

/** Server-side authorization mirrors this guard; this only improves UX. */
export function RequireRole({ allowedRoles, permission, children }: RequireRoleProps) {
  const { initialized, isAuthenticated, hasRole, hasPermission } = useAuthStore();

  if (!initialized) return <AuthLoading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const permitted = allowedRoles ? hasRole(allowedRoles) : permission ? hasPermission(permission) : true;
  if (!permitted) return <Navigate to="/unauthorized" replace />;

  return children ? <>{children}</> : <Outlet />;
}

/** Redirects authenticated users away from login/register/password screens. */
export function GuestOnly({ children }: { readonly children?: ReactNode }) {
  const { initialized, isAuthenticated, profile } = useAuthStore();

  if (!initialized) return <AuthLoading />;
  if (isAuthenticated) return <Navigate to={homePathForRole(profile?.role)} replace />;
  return children ? <>{children}</> : <Outlet />;
}
