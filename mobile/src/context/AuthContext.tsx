import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { api, getStoredRefreshToken, setTokens } from '../lib/api';
import { Language, translations } from '../i18n/translations';
import { darkColors, lightColors } from '../theme/tokens';

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'worker' | 'employer' | 'admin';
  isVerified: boolean;
  location: {
    country: string;
    state: string;
    district: string;
    taluk?: string;
    area?: string;
    pincode: string;
  };
}

interface AuthContextValue {
  user: MobileUser | null;
  loading: boolean;
  lang: Language;
  t: (typeof translations)[Language];
  colors: typeof lightColors;
  setLang: (l: Language) => void;
  login: (email: string, password: string) => Promise<MobileUser>;
  register: (payload: Record<string, unknown>) => Promise<MobileUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const scheme = useColorScheme();
  const [user, setUser] = useState<MobileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<Language>('en');

  const colors = scheme === 'dark' ? darkColors : lightColors;
  const t = translations[lang];

  const refreshSession = async () => {
    try {
      const refreshToken = await getStoredRefreshToken();
      if (!refreshToken) {
        setUser(null);
        return;
      }
      const res = await api.post('/auth/refresh', { refreshToken });
      const { accessToken, refreshToken: nextRefresh, user: u } = res.data.data;
      await setTokens(accessToken, nextRefresh);
      setUser(u);
    } catch {
      await setTokens(null, null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const login = async (email: string, password: string): Promise<MobileUser> => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, refreshToken, user: u } = res.data.data;
    await setTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  };

  const register = async (payload: Record<string, unknown>): Promise<MobileUser> => {
    const res = await api.post('/auth/register', payload);
    const { accessToken, refreshToken, user: u } = res.data.data;
    await setTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  };

  const logout = async () => {
    const refreshToken = await getStoredRefreshToken();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } finally {
      await setTokens(null, null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, lang, t, colors, setLang, login, register, logout, refreshSession }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
