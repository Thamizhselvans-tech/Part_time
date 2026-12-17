import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/States';

interface EmployerJob {
  id: string;
  title: string;
  jobType: string;
  status: string;
  requiredWorkers?: number;
  acceptedWorkers?: number;
  vacancies: number;
}

interface ApplicantRecord {
  id: string;
  status: string;
  coverMessage?: string;
  workerId: { id: string; name: string; email: string; phone: string } | string;
}

export const EmployerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create job form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Hospitality');
  const [jobType, setJobType] = useState('part-time');
  const [salaryMin, setSalaryMin] = useState('800');
  const [salaryType, setSalaryType] = useState('daily');
  const [requiredWorkers, setRequiredWorkers] = useState('2');
  const [matchingMode, setMatchingMode] = useState('area');
  const [formMsg, setFormMsg] = useState('');

  const loadJobs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/jobs/mine', { params: { limit: 50 } });
      setJobs(res.data?.data?.items || []);
    } catch {
      setError('Failed to load your job postings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const loadApplicants = async (jobId: string) => {
    setSelectedJobId(jobId);
    const res = await api.get(`/applications/job/${jobId}`);
    setApplicants(res.data?.data?.items || []);
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg('');
    try {
      await api.post('/jobs', {
        title,
        description,
        category,
        jobType,
        salary: { min: Number(salaryMin), currency: 'INR' },
        salaryType,
        vacancies: Number(requiredWorkers),
        requiredWorkers: Number(requiredWorkers),
        matchingMode,
        location: user?.location || {
          country: 'India',
          state: 'Karnataka',
          district: 'Bengaluru Urban',
          taluk: 'Bengaluru South',
          area: 'Koramangala',
          pincode: '560034',
        },
        deadline: new Date(Date.now() + 14 * 86400_000).toISOString(),
        status: 'open',
      });
      setTitle('');
      setDescription('');
      setFormMsg('Job posted successfully!');
      loadJobs();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Failed to create job.';
      setFormMsg(msg);
    }
  };

  const handleApplicantStatus = async (appId: string, status: string) => {
    await api.patch(`/applications/${appId}/status`, { status });
    if (selectedJobId) loadApplicants(selectedJobId);
    loadJobs();
  };

  const activeJobsCount = jobs.filter((j) => ['open', 'active'].includes(j.status)).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <h1 className="text-3xl font-bold text-navy-900 dark:text-white">Employer Dashboard</h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-2xl font-bold">{jobs.length}</p>
          <p className="text-xs text-slate-500">Total Jobs Posted</p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-2xl font-bold">{activeJobsCount}</p>
          <p className="text-xs text-slate-500">Open Jobs</p>
        </div>
      </div>

      {/* Create Job Form */}
      <form
        onSubmit={handleCreateJob}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-navy-900 dark:text-white">Post a New Job</h2>
        {formMsg && <p className="text-sm font-medium text-brand-500">{formMsg}</p>}
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Job title (e.g. Evening Waiter)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          />
          <select
            value={jobType}
            onChange={(e) => setJobType(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="part-time">Part-time</option>
            <option value="full-time">Full-time</option>
            <option value="daily-wage">Daily Wage</option>
            <option value="temporary">Temporary</option>
            <option value="freelance">Freelance</option>
            <option value="internship">Internship</option>
            <option value="local">Local</option>
            <option value="remote">Remote</option>
          </select>
          <select
            value={matchingMode}
            onChange={(e) => setMatchingMode(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="area">Match by Area</option>
            <option value="pincode">Match by Pincode</option>
            <option value="taluk">Match by Taluk</option>
            <option value="district">Match by District</option>
          </select>
          <input
            type="number"
            required
            min={0}
            placeholder="Salary (INR)"
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={salaryType}
              onChange={(e) => setSalaryType(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
              <option value="hourly">Hourly</option>
              <option value="fixed">Fixed</option>
            </select>
            <input
              type="number"
              min={1}
              required
              placeholder="Workers"
              value={requiredWorkers}
              onChange={(e) => setRequiredWorkers(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Describe responsibilities, shift timing, and requirements..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
        />
        <button
          type="submit"
          className="rounded-xl bg-brand-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 transition"
        >
          Publish Job
        </button>
      </form>

      {/* Jobs List */}
      <div>
        <h2 className="text-xl font-bold mb-4">Manage Jobs & Applicants</h2>
        {loading ? (
          <LoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadJobs} />
        ) : jobs.length === 0 ? (
          <EmptyState title="No jobs posted yet" description="Use the form above to post your first job." />
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <h3 className="font-bold text-navy-900 dark:text-white">{job.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {job.jobType} · Status: <span className="font-semibold uppercase">{job.status}</span> · Confirmed: {job.acceptedWorkers || 0}/{job.requiredWorkers || job.vacancies}
                  </p>
                </div>
                <button
                  onClick={() => loadApplicants(job.id)}
                  className="rounded-xl border border-brand-500 px-4 py-1.5 text-xs font-semibold text-brand-600 dark:text-blue-400 hover:bg-brand-500/10"
                >
                  View Applicants
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedJobId && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="text-lg font-bold">Applicants</h3>
          {applicants.length === 0 ? (
            <p className="text-sm text-slate-500">No applicants for this job yet.</p>
          ) : (
            applicants.map((a) => {
              const worker = typeof a.workerId === 'object' ? a.workerId : null;
              return (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <p className="font-semibold">{worker?.name || 'Worker'}</p>
                    <p className="text-xs text-slate-500">{worker?.email} · {worker?.phone} · Status: {a.status}</p>
                    {a.coverMessage && <p className="text-xs mt-1 text-slate-600 dark:text-slate-400">{a.coverMessage}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleApplicantStatus(a.id, 'shortlisted')} className="rounded-lg bg-amber-100 text-amber-800 px-3 py-1 text-xs font-semibold">Shortlist</button>
                    <button onClick={() => handleApplicantStatus(a.id, 'accepted')} className="rounded-lg bg-emerald-600 text-white px-3 py-1 text-xs font-semibold">Accept</button>
                    <button onClick={() => handleApplicantStatus(a.id, 'rejected')} className="rounded-lg bg-red-100 text-red-700 px-3 py-1 text-xs font-semibold">Reject</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
