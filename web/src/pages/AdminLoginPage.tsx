import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, Lock, Mail, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AdminLoginPage: React.FC = () => {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const u = await login(email, password);
      if (u.role !== 'admin') {
        await logout();
        setError(
          'This web portal is exclusively for WorkConnect Administrators. Workers and Employers must use the WorkConnect Android app.'
        );
        return;
      }
      navigate('/admin');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Invalid administrator credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950 px-4 py-12">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#142B5E] text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#142B5E] dark:text-white">WorkConnect Admin</h1>
            <p className="text-xs text-slate-500">Work Today. Earn Tomorrow.</p>
          </div>
        </div>

        <p className="mt-5 text-sm text-slate-600 dark:text-slate-300">
          Sign in with your verified administrator account to manage platform operations.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-3 text-xs font-medium text-[#DC2626] dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Admin Email
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 focus-within:border-[#2563EB]">
              <Mail className="h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                placeholder="admin@workconnect.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Password
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 focus-within:border-[#2563EB]">
              <Lock className="h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition"
          >
            {submitting ? 'Verifying...' : 'Sign in to Admin Portal'}
          </button>
        </form>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-600 dark:text-slate-400">
          <Smartphone className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          <span>
            Looking for part-time work or hiring workers? Please use the{' '}
            <strong className="text-slate-800 dark:text-slate-200">WorkConnect Android App</strong>.
          </span>
        </div>
      </motion.div>
    </div>
  );
};
