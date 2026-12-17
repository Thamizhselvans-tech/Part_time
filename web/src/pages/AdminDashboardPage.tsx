import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { ErrorState, LoadingSkeleton } from '../components/States';

interface Analytics {
  totalUsers: number;
  totalWorkers: number;
  totalEmployers: number;
  activeJobs: number;
  totalApplications: number;
  openReports: number;
}

export const AdminDashboardPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string; role: string; accountStatus?: string }>>([]);
  const [reports, setReports] = useState<Array<{ id: string; reason: string; description: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, uRes, rRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/users', { params: { limit: 20 } }),
        api.get('/admin/reports', { params: { limit: 20 } }),
      ]);
      setAnalytics(aRes.data?.data?.analytics || null);
      setUsers(uRes.data?.data?.items || []);
      setReports(rRes.data?.data?.items || []);
    } catch {
      setError('Admin access required or failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const toggleSuspend = async (uid: string, currentStatus?: string) => {
    const nextActive = currentStatus === 'suspended' || currentStatus === 'blocked';
    await api.patch(`/admin/users/${uid}/status`, {
      isActive: nextActive,
      reason: nextActive ? 'Reactivated by admin' : 'Suspended by admin',
    });
    loadAdmin();
  };

  const resolveReport = async (id: string) => {
    await api.patch(`/admin/reports/${id}`, {
      status: 'resolved',
      resolution: 'Reviewed and resolved by admin.',
    });
    loadAdmin();
  };

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (error) return <div className="mx-auto max-w-7xl px-4 py-10"><ErrorState message={error} onRetry={loadAdmin} /></div>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <h1 className="text-3xl font-bold text-navy-900 dark:text-white">Admin Dashboard (Real Data)</h1>

      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Users', val: analytics.totalUsers },
            { label: 'Workers', val: analytics.totalWorkers },
            { label: 'Employers', val: analytics.totalEmployers },
            { label: 'Active Jobs', val: analytics.activeJobs },
            { label: 'Applications', val: analytics.totalApplications },
            { label: 'Open Reports', val: analytics.openReports },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-2xl font-bold">{c.val}</p>
              <p className="text-xs text-slate-500">{c.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-lg font-bold mb-4">Users</h2>
          <div className="space-y-3">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 text-sm">
                <div>
                  <p className="font-semibold">{u.name} ({u.role})</p>
                  <p className="text-xs text-slate-500">{u.email} · {u.accountStatus || 'active'}</p>
                </div>
                {u.role !== 'admin' && (
                  <button
                    onClick={() => toggleSuspend(u.id, u.accountStatus)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                  >
                    {u.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-lg font-bold mb-4">Reports</h2>
          <div className="space-y-3">
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500">No reports filed.</p>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 text-sm">
                  <div>
                    <p className="font-semibold">{r.reason} ({r.status})</p>
                    <p className="text-xs text-slate-500">{r.description}</p>
                  </div>
                  {r.status === 'open' && (
                    <button
                      onClick={() => resolveReport(r.id)}
                      className="rounded-lg bg-brand-500 px-3 py-1 text-xs font-semibold text-white"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
