import { useState, type ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { DataSourceBanner } from '../ui/DataSourceBanner';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { showDemoBanner } = useAuth();

  return (
    <div className="app-canvas-bg flex h-screen w-full overflow-hidden">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopBar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-7">
          <div className="mx-auto max-w-[1460px] space-y-5 pb-8">
            {showDemoBanner && <DataSourceBanner />}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
