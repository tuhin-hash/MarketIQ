import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { CurrencyCode, DateRangePreset, UserProfile } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  currency: CurrencyCode;
  defaultDateRange: DateRangePreset;
  compactTables: boolean;
  showDemoBanner: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { full_name: string; email: string; password: string; job_title?: string; company?: string }) => Promise<void>;
  logout: () => void;
  setUser: (user: UserProfile) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const applyUser = useCallback(
    (u: UserProfile) => {
      setUserState(u);
      if (u.preferences?.theme) {
        setTheme(u.preferences.theme);
      }
    },
    [setTheme]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUserState(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUserState(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await api.me();
      applyUser(profile);
    } catch {
      setStoredToken(null);
      setUserState(null);
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    refreshUser();
    const handler = () => logout();
    window.addEventListener('marketiq:unauthorized', handler);
    return () => window.removeEventListener('marketiq:unauthorized', handler);
  }, [refreshUser, logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      setStoredToken(res.access_token);
      applyUser(res.user);
    },
    [applyUser]
  );

  const register = useCallback(
    async (payload: { full_name: string; email: string; password: string; job_title?: string; company?: string }) => {
      const res = await api.register(payload);
      setStoredToken(res.access_token);
      applyUser(res.user);
    },
    [applyUser]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        currency: user?.preferences?.currency ?? 'USD',
        defaultDateRange: user?.preferences?.default_date_range ?? 'all',
        compactTables: user?.preferences?.compact_tables ?? false,
        showDemoBanner: user?.preferences?.show_demo_banner ?? true,
        login,
        register,
        logout,
        setUser: applyUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
