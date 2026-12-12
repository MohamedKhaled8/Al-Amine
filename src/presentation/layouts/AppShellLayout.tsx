import { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { useUiStore } from '@application/state/useUiStore';

export interface AppShellLayoutProps {
  readonly header?: ReactNode;
  readonly sidebar?: ReactNode;
  readonly children?: ReactNode;
}

export function AppShellLayout({ header, sidebar, children }: AppShellLayoutProps) {
  const { direction, isSidebarOpen } = useUiStore();

  return (
    <div dir={direction} className="app-shell">
      {header && <header className="app-shell__header">{header}</header>}
      <div className="app-shell__body">
        {sidebar && isSidebarOpen && (
          <aside className="app-shell__sidebar">{sidebar}</aside>
        )}
        <main className="app-shell__main">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
