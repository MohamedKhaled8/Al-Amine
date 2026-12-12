import { Profile } from '@domain/entities/Profile';
import { UserRole } from '@domain/enums';
import { create } from 'zustand';

export interface AuthState {
  readonly userId: string | null;
  readonly profile: Profile | null;
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  /** True once the persisted session has been validated against the backend. */
  readonly initialized: boolean;
  readonly authError: string | null;
  setSession: (userId: string | null, profile: Profile | null) => void;
  setProfile: (profile: Profile | null) => void;
  setLoading: (isLoading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  setAuthError: (message: string | null) => void;
  hasRole: (allowedRoles: readonly UserRole[]) => boolean;
  hasPermission: (permission: string) => boolean;
  reset: () => void;
}

const STORAGE_KEY = 'alamin-auth-session';

interface PersistedSession {
  userId: string | null;
  profile: Profile | null;
}

function readSession(): PersistedSession {
  if (typeof window === 'undefined') return { userId: null, profile: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { userId: null, profile: null };
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    return { userId: parsed.userId ?? null, profile: parsed.profile ?? null };
  } catch {
    return { userId: null, profile: null };
  }
}

function writeSession(userId: string | null, profile: Profile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!userId || !profile) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, profile }));
  } catch {
    /* storage unavailable — session stays in memory only */
  }
}

const initial = readSession();

export const useAuthStore = create<AuthState>((set, get) => ({
  userId: initial.userId,
  profile: initial.profile,
  isAuthenticated: Boolean(initial.userId && initial.profile),
  isLoading: false,
  initialized: false,
  authError: null,

  setSession: (userId, profile) => {
    writeSession(userId, profile);
    set({
      userId,
      profile,
      isAuthenticated: Boolean(userId && profile),
      isLoading: false,
      initialized: true,
    });
  },

  setProfile: (profile) => {
    const userId = profile?.id ?? null;
    writeSession(userId, profile);
    set({
      userId,
      profile,
      isAuthenticated: Boolean(userId && profile),
    });
  },

  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (initialized) => set({ initialized }),
  setAuthError: (authError) => set({ authError }),

  hasRole: (allowedRoles) => {
    const role = get().profile?.role;
    return role ? allowedRoles.includes(role) : false;
  },

  hasPermission: (permission) => {
    const role = get().profile?.role;
    if (!role) return false;
    // Kept in sync with the server-side role matrix; the backend remains the
    // source of truth for every protected API.
    const permissions: Record<UserRole, readonly string[]> = {
      [UserRole.SUPER_ADMIN]: [
        'dashboard',
        'students',
        'teachers',
        'attendance',
        'finance',
        'library',
        'reports',
        'portal',
        'users',
        'roles',
        'audit',
        'profile',
      ],
      [UserRole.ADMIN]: [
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
      [UserRole.SUPERVISOR]: [
        'dashboard',
        'students',
        'teachers',
        'attendance',
        'library',
        'reports',
        'portal',
        'profile',
      ],
      [UserRole.TEACHER]: ['dashboard', 'students', 'attendance', 'library', 'profile'],
      [UserRole.STUDENT]: ['dashboard', 'library', 'portal', 'profile'],
    };
    return permissions[role].includes(permission);
  },

  reset: () => {
    writeSession(null, null);
    set({
      userId: null,
      profile: null,
      isAuthenticated: false,
      isLoading: false,
      initialized: true,
    });
  },
}));
