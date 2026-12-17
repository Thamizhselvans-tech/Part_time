import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/States';

interface ApplicationRecord {
  id: string;
  status: string;
  appliedAt: string;
  jobId: { id?: string; title?: string; location?: { area?: string; district?: string } } | string;
}

export const WorkerDashboardPage: React.FC = () => {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [appsRes, savedRes] = await Promise.all([
        api.get('/applications/mine', { params: { limit: 50 } }),
        api.get('/jobs/saved/me', { params: { limit: 50 } }),
      ]);
      setApplications(appsRes.data?.data?.items || []);
      setSavedCount(savedRes.data?.data?.pagination?.total || 0);
    } catch {
      setError('Failed to load your dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleWithdraw = async (id: string) => {
    await api.post(`/applications/${id}/withdraw`);
    loadData();
  };

  const pending = applications.filter((a) => ['applied', 'viewed', 'notified'].includes(a.status)).length;
  const shortlisted = applications.filter((a) => a.status === 'shortlisted').length;
  const accepted = applications.filter((a) => ['accepted', 'confirmed'].includes(a.status)).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-navy-900 dark:text-white">Worker Dashboard</h1>
        <Link
          to="/jobs"
          className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
        >
          Browse Jobs
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: 'Total Applications', val: applications.length },
          { label: 'Pending', val: pending },
          { label: 'Shortlisted', val: shortlisted },
          { label: 'Accepted', val: accepted },
          { label: 'Saved Jobs', val: savedCount },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-2xl font-bold text-navy-900 dark:text-white">{s.val}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      <div>
        <h2 className="text-xl font-bold text-navy-900 dark:text-white mb-4">My Applications</h2>
        {loading ? (
          <LoadingSkeleton count={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : applications.length === 0 ? (
          <EmptyState
            title="No applications yet"
            description="Search for local jobs and apply for free."
            action={
              <Link to="/jobs" className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
                Find Jobs
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const jobObj = typeof app.jobId === 'object' ? app.jobId : null;
              return (
                <div
                  key={app.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-bold text-navy-900 dark:text-white">
                      {jobObj?.title || 'Job Listing'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Status: <span className="font-semibold uppercase text-brand-500">{app.status}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {jobObj?.id && (
                      <Link
                        to={`/jobs/${jobObj.id}`}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                      >
                        View Job
                      </Link>
                    )}
                    {!['withdrawn', 'rejected', 'accepted', 'confirmed'].includes(app.status) && (
                      <button
                        onClick={() => handleWithdraw(app.id)}
                        className="rounded-xl border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-semibold text-red-600"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
