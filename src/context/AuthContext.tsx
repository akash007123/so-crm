import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { API_BASE, apiFetch, setAccessToken, unwrapApiPayload } from '../api/client';
import type { AssignableUser, AuthUser } from '../types/crm';

interface AuthContextValue {
  user: AuthUser | null;
  assignableUsers: AssignableUser[];
  loading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('vantage_theme') : null;
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('vantage_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const refreshProfile = useCallback(async () => {
    const data = await apiFetch<{ user: AuthUser; assignableUsers: AssignableUser[] }>('/auth/me');
    setUser(data.user);
    setAssignableUsers(data.assignableUsers || []);
  }, []);

  // On mount, attempt silent session restore via HttpOnly refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'VantageCRM',
          },
        });
        if (res.ok && active) {
          const raw = await res.json();
          const data = unwrapApiPayload<{ accessToken?: string }>(raw);
          if (data?.accessToken) {
            setAccessToken(data.accessToken);
            await refreshProfile();
          }
        }
      } catch {
        // Not signed in
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  const login = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const data = await apiFetch<{ accessToken: string; user: AuthUser }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, rememberMe }),
        },
        false
      );
      if (!data?.accessToken || !data?.user) {
        throw new Error('Sign in response was incomplete. Please try again.');
      }
      setAccessToken(data.accessToken);
      setUser(data.user);
      setLoading(false);
      try {
        await refreshProfile();
      } catch {
        // Keep authenticated session from /auth/login even if secondary profile enrichment fails
      }
    },
    [refreshProfile]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' }, false);
    } catch {
      // ignore network error on logout
    }
    setAccessToken(null);
    setUser(null);
    setAssignableUsers([]);
  }, []);

  const hasPermission = useCallback(
    (perm: string) => {
      if (!user) return false;
      return user.permissions.includes(perm);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        assignableUsers,
        loading,
        theme,
        toggleTheme,
        login,
        logout,
        refreshProfile,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
