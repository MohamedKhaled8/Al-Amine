import { create } from 'zustand';

export type Locale = 'ar' | 'en';
export type Direction = 'rtl' | 'ltr';

export interface UiState {
  readonly locale: Locale;
  readonly direction: Direction;
  readonly isSidebarOpen: boolean;
  setLocale: (locale: Locale) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  locale: 'ar',
  direction: 'rtl',
  isSidebarOpen: true,

  setLocale: (locale) =>
    set({
      locale,
      direction: locale === 'ar' ? 'rtl' : 'ltr',
    }),

  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),

  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),
}));
