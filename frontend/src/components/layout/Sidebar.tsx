import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  LayoutDashboard,
  Megaphone,
  Radio,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { MarketIQLogo } from '../ui/Logo';

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/channels', label: 'Channels', icon: Radio },
  { to: '/segmentation', label: 'Segmentation', icon: Users },
  { to: '/insights', label: 'AI Insights', icon: Sparkles, badge: 'AI' },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const renderNav = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-16 items-center border-b border-slate-200/80 dark:border-white/10 px-4',
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        )}
      >
        <MarketIQLogo collapsed={collapsed && !isMobile} />
        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150',
                collapsed && !isMobile && 'justify-center px-2',
                isActive
                  ? 'bg-gradient-to-r from-brand-electric/15 to-brand-violet/10 text-brand-electric dark:text-white border border-brand-blue/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white border border-transparent'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-brand-blue to-brand-violet" />
                )}
                <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-brand-blue' : 'opacity-80')} />
                {(!collapsed || isMobile) && (
                  <>
                    <span className="flex-1 truncate">{label}</span>
                    {badge && (
                      <span className="rounded-md bg-gradient-to-r from-brand-blue/20 to-brand-violet/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-blue dark:text-violet-300">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200/80 dark:border-white/10 p-3">
        {!isMobile && (
          <button
            onClick={onToggleCollapse}
            className={cn(
              'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white',
              collapsed && 'justify-center px-2'
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed && <span>Collapse panel</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 border-r border-slate-200/80 dark:border-white/10 transition-all duration-200',
          collapsed ? 'w-[74px]' : 'w-[244px]'
        )}
        style={{ backgroundColor: 'var(--bg-sidebar)' }}
      >
        {renderNav(false)}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[256px] border-r border-slate-200 dark:border-white/10 shadow-2xl"
              style={{ backgroundColor: 'var(--bg-sidebar)' }}
            >
              {renderNav(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
