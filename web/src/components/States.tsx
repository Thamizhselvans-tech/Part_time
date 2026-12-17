import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export const LoadingSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-4">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="animate-pulse rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
      >
        <div className="h-5 w-1/3 rounded bg-slate-200 dark:bg-slate-800 mb-3" />
        <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800/70 mb-2" />
        <div className="h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-10 text-center">
    <Inbox className="mx-auto h-10 w-10 text-slate-400 mb-3" />
    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-6 text-center">
    <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400 mb-2" />
    <p className="text-sm font-medium text-red-800 dark:text-red-300">{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition"
      >
        <RefreshCw className="h-3.5 w-3.5" /> Retry
      </button>
    )}
  </div>
);
