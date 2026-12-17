import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, setAccessToken } from '../lib/api';

export interface User {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone: string;
  role: 'worker' | 'employer' | 'admin';
  isVerified: boolean;
  isActive: boolean;
  profileImage?: string;
  location: {
    country: string;
    state: string;
    district: string;
    taluk?: string;
    city?: string;
    area?: string;
    locality?: string;
    pincode: string;
  };
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('wc_theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('wc_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  const refreshUser = async () => {
    try {
      const refreshRes = await api.post('/auth/refresh');
      const token = refreshRes.data?.data?.accessToken;
      if (token) {
        setAccessToken(token);
        setUser(refreshRes.data?.data?.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, user: loggedInUser } = res.data.data;
    setAccessToken(accessToken);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await api.post('/auth/register', payload);
    const { accessToken, user: createdUser } = res.data.data;
    setAccessToken(accessToken);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, darkMode, toggleDarkMode, login, register, logout, refreshUser }}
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
