import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { api, getStoredRefreshToken, loadStoredApiBaseUrl, setTokens } from '../lib/api';
import {
  getFirebaseAuth,
  signOutFirebaseAuth,
  subscribeFirebaseAuthState,
} from '../config/firebase';
import { registerForPushNotificationsAsync } from '../lib/notifications';
import { Language, translations } from '../i18n/translations';
import { darkColors, lightColors } from '../theme/tokens';

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'worker' | 'employer' | 'admin';
  isVerified: boolean;
  verificationStatus?: string;
  accountStatus?: string;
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
  loginWithFirebaseIdToken: (
    idToken: string,
    provisionPayload?: {
      fullName: string;
      phoneNumber: string;
      email?: string;
      role: 'worker' | 'employer';
      businessName?: string;
      businessType?: string;
      location: Record<string, string>;
    }
  ) => Promise<MobileUser>;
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
      await loadStoredApiBaseUrl();
      const fbAuth = getFirebaseAuth();
      const fbUser = fbAuth?.currentUser;
      if (fbUser) {
        const idToken = await fbUser.getIdToken(true);
        await setTokens(idToken);
        const meRes = await api.get('/auth/me');
        const u = meRes.data?.data?.user as MobileUser;
        setUser(u);
        registerForPushNotificationsAsync();
        return;
      }

      const refreshToken = await getStoredRefreshToken();
      if (!refreshToken) {
        setUser(null);
        return;
      }
      const res = await api.post('/auth/refresh', { refreshToken });
      const { accessToken, refreshToken: nextRefresh, user: u } = res.data.data;
      await setTokens(accessToken, nextRefresh);
      setUser(u);
      registerForPushNotificationsAsync();
    } catch {
      await setTokens(null, null).catch(() => null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsub = subscribeFirebaseAuthState(() => {
      refreshSession();
    });
    return () => unsub();
  }, []);

  const login = async (email: string, password: string): Promise<MobileUser> => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, refreshToken, user: u } = res.data.data;
    await setTokens(accessToken, refreshToken);
    setUser(u);
    registerForPushNotificationsAsync();
    return u;
  };

  const loginWithFirebaseIdToken = async (
    idToken: string,
    provisionPayload?: {
      fullName: string;
      phoneNumber: string;
      email?: string;
      role: 'worker' | 'employer';
      businessName?: string;
      businessType?: string;
      location: Record<string, string>;
    }
  ): Promise<MobileUser> => {
    await setTokens(idToken);
    if (provisionPayload) {
      const res = await api.post('/auth/provision', provisionPayload, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const u = res.data.data.user as MobileUser;
      setUser(u);
      registerForPushNotificationsAsync();
      return u;
    }
    const meRes = await api.get('/auth/me', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const u = meRes.data.data.user as MobileUser;
    setUser(u);
    registerForPushNotificationsAsync();
    return u;
  };

  const register = async (payload: Record<string, unknown>): Promise<MobileUser> => {
    const res = await api.post('/auth/register', payload);
    const { accessToken, refreshToken, user: u } = res.data.data;
    await setTokens(accessToken, refreshToken);
    setUser(u);
    registerForPushNotificationsAsync();
    return u;
  };

  const logout = async () => {
    const refreshToken = await getStoredRefreshToken().catch(() => null);
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
      await signOutFirebaseAuth();
    } finally {
      await setTokens(null, null).catch(() => null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        lang,
        t,
        colors,
        setLang,
        login,
        loginWithFirebaseIdToken,
        register,
        logout,
        refreshSession,
      }}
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
