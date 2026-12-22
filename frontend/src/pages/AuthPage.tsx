import { motion } from 'framer-motion';
import { ArrowRight, Lock, Mail, ShieldCheck, Sparkles, TrendingUp, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { MarketIQLogo } from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_EMAIL = (import.meta.env.VITE_DEMO_USER_EMAIL as string | undefined) || 'demo@marketiq.io';
const DEMO_PASSWORD = (import.meta.env.VITE_DEMO_USER_PASSWORD as string | undefined) || '';

export function AuthPage() {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [jobTitle, setJobTitle] = useState('Digital Marketing Analyst');
  const [company, setCompany] = useState('MarketIQ Workspace');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        notify('Welcome back to MarketIQ.', 'success');
      } else {
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          job_title: jobTitle.trim(),
          company: company.trim(),
        });
        notify('Workspace account created.', 'success');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoEmail() {
    setMode('login');
    setEmail(DEMO_EMAIL);
    if (DEMO_PASSWORD) {
      setPassword(DEMO_PASSWORD);
    } else {
      setError('Set VITE_DEMO_USER_PASSWORD in .env for one-click fill, or enter the demo password from SETUP_GUIDE.md.');
      return;
    }
    setError(null);
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-navy-850 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25';

  return (
    <div className="app-canvas-bg grid min-h-screen lg:grid-cols-12">
      {/* Left executive showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-200/70 dark:border-white/10 p-10 lg:col-span-7 lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-brand-blue/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-10 right-0 h-80 w-80 rounded-full bg-brand-violet/20 blur-3xl" />

        <div className="relative z-10">
          <MarketIQLogo />
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/30 bg-brand-blue/10 px-3 py-1 text-xs font-medium text-brand-electric dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Marketing Intelligence Platform
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            Turn multi-channel ad spend into{' '}
            <span className="bg-gradient-to-r from-brand-blue to-brand-iris bg-clip-text text-transparent">
              measurable revenue growth.
            </span>
          </h1>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
            MarketIQ unifies Google Ads, Meta Ads, LinkedIn Ads, Organic Search, and Email Marketing into one
            PostgreSQL-backed analytics workspace with Scikit-learn RFM segmentation, automated anomaly detection,
            and AI budget recommendations.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-4">
            {[
              { icon: TrendingUp, title: 'ROAS & ROI', desc: 'Division-safe KPI calculations across 7+ months' },
              { icon: Users, title: 'RFM + K-Means', desc: '600 customers clustered with Silhouette scoring' },
              { icon: ShieldCheck, title: 'Ollama + Fallback', desc: 'Evidence-backed AI insights, zero hallucinated stats' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="surface-card rounded-2xl p-4 shadow-card dark:shadow-card-dark">
                <Icon className="h-5 w-5 text-brand-blue" />
                <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
                <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-slate-400">
          Portfolio Project for Digital Marketing &amp; Analytics • Powered by synthetic PostgreSQL demonstration data
        </p>
      </div>

      {/* Right auth card */}
      <div className="flex items-center justify-center p-6 sm:p-10 lg:col-span-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="surface-card w-full max-w-md rounded-3xl p-7 shadow-2xl"
        >
          <div className="mb-6 lg:hidden">
            <MarketIQLogo />
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in to MarketIQ' : 'Create analyst account'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'login'
                ? 'Access your marketing analytics workspace backed by PostgreSQL.'
                : 'Register a local account to manage campaigns and generate reports.'}
            </p>
          </div>

          {/* Demo helper */}
          <div className="mb-5 rounded-2xl border border-brand-blue/25 bg-brand-blue/5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-white">Portfolio Demo Workspace</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{DEMO_EMAIL} (synthetic local account)</p>
              </div>
              <Button type="button" size="sm" variant="secondary" onClick={fillDemoEmail}>
                Use Demo
              </Button>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="auth-name">
                    Full Name
                  </label>
                  <input id="auth-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} placeholder="Your name" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="auth-title">
                      Role Title
                    </label>
                    <input id="auth-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="auth-company">
                      Company
                    </label>
                    <input id="auth-company" value={company} onChange={(e) => setCompany(e.target.value)} className={inputCls} />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="auth-email">
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputCls} pl-9`}
                  placeholder="demo@marketiq.io"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="auth-password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pl-9`}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                New analyst?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold text-brand-blue hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-semibold text-brand-blue hover:underline"
                >
                  Sign in instead
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
