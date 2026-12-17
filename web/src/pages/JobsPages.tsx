import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MapPin, Bookmark, Flag, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/States';

interface JobRecord {
  id: string;
  employerId: string;
  title: string;
  description: string;
  category: string;
  skills: string[];
  salary: { min: number; max?: number; currency: string };
  salaryType: string;
  jobType: string;
  workMode: string;
  vacancies: number;
  requiredWorkers?: number;
  acceptedWorkers?: number;
  experienceRequired: string;
  educationRequired: string;
  deadline: string;
  status: string;
  location: { area?: string; locality?: string; taluk?: string; city?: string; district: string; state: string; pincode: string };
}

export const JobSearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [area, setArea] = useState(searchParams.get('area') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [jobType, setJobType] = useState(searchParams.get('jobType') || '');
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchJobs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/jobs', {
        params: {
          keyword: keyword || undefined,
          area: area || undefined,
          category: category || undefined,
          jobType: jobType || undefined,
          limit: 20,
        },
      });
      setJobs(res.data?.data?.items || []);
    } catch {
      setError('Failed to load jobs. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [searchParams]);

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (keyword) next.set('keyword', keyword);
    if (area) next.set('area', area);
    if (category) next.set('category', category);
    if (jobType) next.set('jobType', jobType);
    setSearchParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-navy-900 dark:text-white">Find Local & Flexible Jobs</h1>

      <form
        onSubmit={applyFilters}
        className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
      >
        <input
          type="text"
          placeholder="Keyword or skill"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Area / locality"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
        />
        <input
          type="text"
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
          <option value="">All Job Types</option>
          <option value="part-time">Part-time</option>
          <option value="full-time">Full-time</option>
          <option value="daily-wage">Daily Wage</option>
          <option value="temporary">Temporary</option>
          <option value="freelance">Freelance</option>
          <option value="internship">Internship</option>
          <option value="local">Local</option>
          <option value="remote">Remote</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 transition"
        >
          Apply Filters
        </button>
      </form>

      <div className="mt-8">
        {loading ? (
          <LoadingSkeleton count={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchJobs} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No matching jobs found"
            description="Try clearing some filters or searching a broader area."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job) => (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-brand-500 hover:shadow-md transition"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-brand-500/10 px-2.5 py-1 text-xs font-semibold text-brand-600 dark:text-blue-400">
                    {job.jobType}
                  </span>
                  <span className="text-xs text-slate-500">{job.category}</span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-navy-900 dark:text-white">{job.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {job.description}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-1 text-slate-500">
                    <MapPin className="h-4 w-4" />
                    {job.location?.area || job.location?.locality}, {job.location?.district}
                  </span>
                  <span className="font-semibold text-navy-900 dark:text-white">
                    ₹{job.salary?.min} / {job.salaryType}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const JobDetailsPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState<JobRecord | null>(null);
  const [coverMessage, setCoverMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadJob = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/jobs/${id}`);
      setJob(res.data?.data?.job || null);
    } catch {
      setError('Job not found or unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJob();
  }, [id]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      await api.post(`/applications/jobs/${id}`, { coverMessage });
      setStatusMsg('Application submitted! You can track it in your dashboard.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Failed to apply.';
      setStatusMsg(msg);
    }
  };

  const handleSave = async () => {
    try {
      await api.post(`/jobs/${id}/save`);
      setStatusMsg('Job saved to your Saved Jobs list.');
    } catch {
      setStatusMsg('Could not save job.');
    }
  };

  const handleReport = async () => {
    try {
      await api.post('/reports', {
        jobId: id,
        reason: 'fake_job',
        description: 'Reported via job details page for review.',
      });
      setStatusMsg('Report submitted to moderators.');
    } catch {
      setStatusMsg('Could not submit report.');
    }
  };

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingSkeleton count={2} /></div>;
  if (error || !job) return <div className="mx-auto max-w-4xl px-4 py-10"><ErrorState message={error} onRetry={loadJob} /></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-lg bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-600 dark:text-blue-400">
              {job.jobType} · {job.workMode}
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
              {job.title}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
              <MapPin className="h-4 w-4" />
              {job.location?.area || job.location?.locality}, {job.location?.taluk || job.location?.city}, {job.location?.district}, {job.location?.state} – {job.location?.pincode}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-navy-900 dark:text-white">
              ₹{job.salary?.min}{job.salary?.max ? ` - ₹${job.salary.max}` : ''}
            </p>
            <p className="text-xs text-slate-500">per {job.salaryType}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 text-sm">
          <div><p className="text-xs text-slate-500">Category</p><p className="font-semibold">{job.category}</p></div>
          <div><p className="text-xs text-slate-500">Workers Needed</p><p className="font-semibold">{job.acceptedWorkers || 0} / {job.requiredWorkers || job.vacancies}</p></div>
          <div><p className="text-xs text-slate-500">Experience</p><p className="font-semibold">{job.experienceRequired}</p></div>
          <div><p className="text-xs text-slate-500">Education</p><p className="font-semibold">{job.educationRequired}</p></div>
        </div>

        <div className="mt-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white">Job Description</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
            {job.description}
          </p>
        </div>

        {job.skills?.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {job.skills.map((s) => (
              <span key={s} className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-medium">
                {s}
              </span>
            ))}
          </div>
        )}

        {statusMsg && (
          <div className="mt-6 flex items-center gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 p-3 text-sm text-brand-700 dark:text-blue-300">
            <CheckCircle2 className="h-4 w-4" /> {statusMsg}
          </div>
        )}

        {user?.role === 'worker' && (
          <form onSubmit={handleApply} className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
            <textarea
              rows={3}
              placeholder="Optional message to the employer..."
              value={coverMessage}
              onChange={(e) => setCoverMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="rounded-xl bg-brand-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 transition"
              >
                Apply Now (Free)
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Bookmark className="h-4 w-4" /> Save Job
              </button>
              <button
                type="button"
                onClick={handleReport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Flag className="h-4 w-4" /> Report
              </button>
            </div>
          </form>
        )}

        {!user && (
          <div className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-6">
            <Link
              to="/login"
              className="inline-block rounded-xl bg-brand-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Log in as Worker to Apply
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
