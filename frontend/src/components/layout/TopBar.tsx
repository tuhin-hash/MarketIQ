import { LogOut, Menu, Moon, Sparkles, Sun, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { NAV_ITEMS } from './Sidebar';

export function TopBar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout, currency } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const active = NAV_ITEMS.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to))) ?? NAV_ITEMS[0];
  const initials = (user?.full_name || 'MQ')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-6 backdrop-blur-md"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            {active.label === 'Overview' ? 'Marketing Overview' : active.label}
          </h1>
          <p className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:block">
            Cross-channel attribution • PostgreSQL live analytics • {currency}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/insights"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 transition hover:bg-violet-500/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          AI Advisor
        </Link>

        <button
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 surface-card text-slate-600 dark:text-slate-300 transition hover:border-brand-blue/40 hover:text-brand-blue"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/10 surface-card py-1.5 pl-1.5 pr-3 transition hover:border-brand-blue/40"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-electric to-brand-violet text-[11px] font-bold text-white">
              {initials}
            </div>
            <div className="hidden text-left leading-tight md:block">
              <div className="max-w-[130px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                {user?.full_name}
              </div>
              <div className="text-[10px] capitalize text-slate-500 dark:text-slate-400">{user?.role}</div>
            </div>
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="surface-card absolute right-0 z-20 mt-2 w-56 rounded-2xl p-2 shadow-2xl">
                <div className="border-b border-slate-200 dark:border-white/10 px-3 py-2">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{user?.full_name}</p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user?.email}</p>
                </div>
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <UserIcon className="h-3.5 w-3.5" />
                  Profile & Preferences
                </Link>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
