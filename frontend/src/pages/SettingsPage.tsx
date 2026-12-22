import { motion } from 'framer-motion';
import { Cpu, Database, Lock, Moon, Save, SlidersHorizontal, Sun, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import type { CurrencyCode, DateRangePreset, ThemeMode } from '../types';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [jobTitle, setJobTitle] = useState(user?.job_title ?? '');
  const [company, setCompany] = useState(user?.company ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [prefTheme, setPrefTheme] = useState<ThemeMode>(user?.preferences?.theme ?? theme);
  const [currency, setCurrency] = useState<CurrencyCode>(user?.preferences?.currency ?? 'USD');
  const [defaultRange, setDefaultRange] = useState<DateRangePreset>(user?.preferences?.default_date_range ?? 'all');
  const [compactTables, setCompactTables] = useState(user?.preferences?.compact_tables ?? false);
  const [showDemoBanner, setShowDemoBanner] = useState(user?.preferences?.show_demo_banner ?? true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const [appInfo, setAppInfo] = useState<{
    app_name: string;
    version: string;
    environment: string;
    database: { status: string; dialect: string; version?: string };
    ai_engine: { active_mode: string; configured_model: string; status_message: string };
    dataset_notice: string;
  } | null>(null);

  useEffect(() => {
    api.getAppInfo().then(setAppInfo).catch(() => {});
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({
        full_name: fullName.trim(),
        job_title: jobTitle.trim(),
        company: company.trim(),
      });
      setUser(updated);
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePrefs(e: FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const updated = await api.updatePreferences({
        theme: prefTheme,
        currency,
        default_date_range: defaultRange,
        compact_tables: compactTables,
        show_demo_banner: showDemoBanner,
        auto_refresh_minutes: 0,
      });
      setTheme(prefTheme);
      setUser(updated);
      notify('Dashboard preferences saved to PostgreSQL.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSavingPwd(false);
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-navy-850 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Settings &amp; Preferences</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your profile, theme, currency display, dashboard defaults, and system status
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Profile */}
        <Card>
          <CardHeader title="Profile Information" subtitle="Synced with your PostgreSQL user account" />
          <form onSubmit={handleSaveProfile} className="space-y-4 px-5 pb-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-name">Full Name</label>
              <input id="set-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-email">Email Address</label>
              <input id="set-email" disabled value={user?.email ?? ''} className={`${inputCls} opacity-60 cursor-not-allowed`} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-title">Job Title</label>
              <input id="set-title" required value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-company">Company</label>
              <input id="set-company" required value={company} onChange={(e) => setCompany(e.target.value)} className={inputCls} />
            </div>
            <Button type="submit" loading={savingProfile}>
              <Save className="h-4 w-4" /> Save Profile
            </Button>
          </form>
        </Card>

        {/* Dashboard Preferences */}
        <Card>
          <CardHeader title="Dashboard &amp; Theme Preferences" subtitle="Controls appearance and default analytical formatting" />
          <form onSubmit={handleSavePrefs} className="space-y-4 px-5 pb-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Appearance Theme</label>
              <div className="grid grid-cols-2 gap-3">
                {([
                  { id: 'dark', label: 'Deep Navy Dark', icon: Moon },
                  { id: 'light', label: 'Executive Light', icon: Sun },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPrefTheme(id);
                      setTheme(id);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                      prefTheme === id
                        ? 'border-brand-blue bg-brand-blue/10 text-brand-electric dark:text-blue-300'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-brand-blue/35'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-currency">Display Currency</label>
                <select id="set-currency" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className={inputCls}>
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="set-range">Default Date Range</label>
                <select id="set-range" value={defaultRange} onChange={(e) => setDefaultRange(e.target.value as DateRangePreset)} className={inputCls}>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last 90 Days</option>
                  <option value="180d">Last 6 Months</option>
                  <option value="all">All Time</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 pt-1 text-xs">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 px-3.5 py-2.5">
                <span className="font-medium text-slate-700 dark:text-slate-200">Compact table row density</span>
                <input
                  type="checkbox"
                  checked={compactTables}
                  onChange={(e) => setCompactTables(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-blue"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 px-3.5 py-2.5">
                <span className="font-medium text-slate-700 dark:text-slate-200">Show synthetic data disclosure banner</span>
                <input
                  type="checkbox"
                  checked={showDemoBanner}
                  onChange={(e) => setShowDemoBanner(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-blue"
                />
              </label>
            </div>

            <Button type="submit" loading={savingPrefs}>
              <SlidersHorizontal className="h-4 w-4" /> Save Preferences
            </Button>
          </form>
        </Card>

        {/* Password Update */}
        <Card>
          <CardHeader title="Security &amp; Password" subtitle="Passwords are salted and hashed with bcrypt" />
          <form onSubmit={handleChangePassword} className="space-y-4 px-5 pb-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="pwd-curr">Current Password</label>
              <input id="pwd-curr" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="pwd-new">New Password (min 8 chars)</label>
              <input id="pwd-new" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls} />
            </div>
            <Button type="submit" variant="secondary" loading={savingPwd}>
              <Lock className="h-4 w-4" /> Update Password
            </Button>
          </form>
        </Card>

        {/* App & Infrastructure Info */}
        <Card>
          <CardHeader title="Application Information" subtitle="Live backend, PostgreSQL, and AI engine health" />
          <div className="space-y-3 px-5 pb-5 text-xs">
            <div className="surface-elevated flex items-center justify-between rounded-xl p-3">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <User className="h-4 w-4 text-brand-blue" /> Version &amp; Environment
              </span>
              <span className="font-mono text-slate-900 dark:text-white">
                {appInfo ? `${appInfo.app_name} v${appInfo.version} (${appInfo.environment})` : 'Loading...'}
              </span>
            </div>

            <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-xl p-3">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <Database className="h-4 w-4 text-emerald-500" /> Primary Database
              </span>
              <Badge tone={appInfo?.database.status === 'healthy' ? 'emerald' : 'rose'}>
                {(appInfo?.database.version || 'PostgreSQL').split(',')[0]} • {appInfo?.database.status || 'checking'}
              </Badge>
            </div>

            <div className="surface-elevated flex items-center justify-between gap-3 rounded-xl p-3">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <Cpu className="h-4 w-4 text-violet-500" /> AI Insight Engine
              </span>
              <Badge tone={appInfo?.ai_engine.active_mode === 'ollama' ? 'emerald' : 'violet'}>
                {appInfo?.ai_engine.active_mode === 'ollama'
                  ? `Ollama (${appInfo.ai_engine.configured_model})`
                  : 'Analytics Fallback'}
              </Badge>
            </div>

            <p className="rounded-xl border border-slate-200 dark:border-white/10 p-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {appInfo?.dataset_notice || 'MarketIQ is an enterprise-grade portfolio project demonstrating full-stack marketing analytics for DeltaX.'}
            </p>
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
