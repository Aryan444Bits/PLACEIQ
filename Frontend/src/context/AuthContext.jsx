import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../lib/api';
import { isDevToken } from '../lib/tokens';

const AuthContext = createContext(null);

// Dev bypass preset profiles (only available in development builds)
export const DEV_USERS = import.meta.env.DEV
  ? {
      student: {
        _id: 'dev-student-001',
        name: 'Alex Johnson',
        email: 'alex.johnson@university.edu',
        role: 'student',
        avatarUrl: null,
        isEmailVerified: true,
      },
      coordinator: {
        _id: 'dev-coord-002',
        name: 'Prof. Sarah Williams',
        email: 'placement.coord@university.edu',
        role: 'coordinator',
        avatarUrl: null,
        isEmailVerified: true,
      },
      recruiter: {
        _id: 'dev-recruiter-003',
        name: 'David Miller',
        email: 'david.miller@stripe.com',
        role: 'recruiter',
        companyName: 'Stripe',
        avatarUrl: null,
        isEmailVerified: true,
      },
      admin: {
        _id: 'dev-admin-004',
        name: 'System Admin',
        email: 'admin@placeiq.ai',
        role: 'admin',
        avatarUrl: null,
        isEmailVerified: true,
      },
    }
  : {};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('cs_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Validate token on mount
  useEffect(() => {
    const token = localStorage.getItem('cs_token');
    if (!token) {
      setLoading(false);
      return;
    }

    // If it's a dev token in DEV mode, do not call backend
    if (import.meta.env.DEV && isDevToken(token)) {
      const stored = localStorage.getItem('cs_user');
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch {
          setUser(null);
        }
      }
      setLoading(false);
      return;
    }

    authApi.getMe()
      .then(({ data }) => {
        const u = data.data?.user ?? null;
        setUser(u);
        if (u) localStorage.setItem('cs_user', JSON.stringify(u));
      })
      .catch(() => {
        localStorage.removeItem('cs_token');
        localStorage.removeItem('cs_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login({ email, password });
    const { token, user: u } = data.data;
    localStorage.setItem('cs_token', token);
    localStorage.setItem('cs_user', JSON.stringify(u));
    setUser(u);
    return u;
  }, []);

  // Quick dev bypass login without backend dependency
  const devLogin = useCallback((role = 'student') => {
    if (!import.meta.env.DEV) return null;
    const devUser = DEV_USERS[role] || DEV_USERS.student;
    const devToken = `dev-token-${role}-${Date.now()}`;
    localStorage.setItem('cs_token', devToken);
    localStorage.setItem('cs_user', JSON.stringify(devUser));
    setUser(devUser);
    return devUser;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await authApi.register(payload);
    const { token, user: u } = data.data;
    localStorage.setItem('cs_token', token);
    localStorage.setItem('cs_user', JSON.stringify(u));
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    const token = localStorage.getItem('cs_token');
    if (token && !isDevToken(token)) {
      try { await authApi.logout(); } catch { /* ignore */ }
    }
    localStorage.removeItem('cs_token');
    localStorage.removeItem('cs_user');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, ...(import.meta.env.DEV ? { devLogin } : {}), register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
