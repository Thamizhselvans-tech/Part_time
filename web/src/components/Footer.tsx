import React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 mt-16">
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col md:flex-row justify-between gap-8">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-brand-500" />
            <span className="font-bold text-navy-900 dark:text-white">WorkConnect</span>
          </div>
          <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
            Trusted hyperlocal and flexible job marketplace. Privacy-first matching using only your registered location — never GPS.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm">
          <div className="space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">Platform</p>
            <Link to="/jobs" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">Browse Jobs</Link>
            <Link to="/about" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">About</Link>
            <Link to="/help" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">Help & FAQ</Link>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">Legal</p>
            <Link to="/privacy" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">Privacy Policy</Link>
            <Link to="/terms" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">Terms of Use</Link>
            <Link to="/contact" className="block text-slate-600 dark:text-slate-400 hover:text-brand-500">Contact</Link>
          </div>
        </div>
      </div>
      <div className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-6 text-xs text-slate-500">
        © {new Date().getFullYear()} WorkConnect. Workers are never charged to apply.
      </div>
    </div>
  </footer>
);
