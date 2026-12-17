import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ShieldCheck,
  MessageSquare,
  CheckCircle2,
  ArrowRight,
  Briefcase,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { LoadingSkeleton } from '../components/States';

interface JobItem {
  id: string;
  title: string;
  category: string;
  jobType: string;
  workMode: string;
  salary: { min: number; max?: number; currency: string };
  salaryType: string;
  location: { area?: string; locality?: string; taluk?: string; city?: string; district: string; state: string };
}

export const LandingPage: React.FC = () => {
  const [keyword, setKeyword] = useState('');
  const [area, setArea] = useState('');
  const [stats, setStats] = useState<{ activeJobs: number; totalWorkers: number; totalEmployers: number } | null>(null);
  const [featuredJobs, setFeaturedJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, jobsRes] = await Promise.all([
          api.get('/stats/public'),
          api.get('/jobs', { params: { limit: 6 } }),
        ]);
        setStats(statsRes.data?.data || null);
        setFeaturedJobs(jobsRes.data?.data?.items || []);
      } catch {
        // Keep graceful empty state if backend is offline
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (area.trim()) params.set('area', area.trim());
    navigate(`/jobs?${params.toString()}`);
  };

  const categories = [
    'Hospitality',
    'Retail',
    'Logistics & Delivery',
    'Skilled Trades',
    'Office & Admin',
    'Events & Catering',
    'Tutoring & Education',
    'Tech & Freelance',
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-brand-500/10 px-4 py-1.5 text-xs font-semibold text-brand-600 dark:text-blue-400">
            <ShieldCheck className="h-4 w-4" /> Privacy-First Hyperlocal Matching · No GPS Tracking
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-6xl">
            Local & Flexible Work, <span className="text-brand-500">Built on Trust</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-slate-300">
            Connecting students, freshers, skilled tradespeople, and daily-wage workers with verified local employers. Free for workers, always.
          </p>

          <form
            onSubmit={handleSearch}
            className="mx-auto mt-8 flex max-w-3xl flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-lg"
          >
            <div className="flex flex-1 items-center gap-2 px-3">
              <Search className="h-5 w-5 text-slate-400" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Job title, skill, or keyword..."
                className="w-full bg-transparent py-2 text-sm outline-none text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex flex-1 items-center gap-2 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 px-3 pt-2 sm:pt-0">
              <MapPin className="h-5 w-5 text-slate-400" />
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Area or locality (e.g. Koramangala)"
                className="w-full bg-transparent py-2 text-sm outline-none text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-brand-500 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-600 transition"
            >
              Search Jobs
            </button>
          </form>

          {stats && (
            <div className="mx-auto mt-10 grid max-w-xl grid-cols-3 gap-4 text-center">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-2xl font-bold text-navy-900 dark:text-white">{stats.activeJobs}</p>
                <p className="text-xs text-slate-500">Active Jobs</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-2xl font-bold text-navy-900 dark:text-white">{stats.totalWorkers}</p>
                <p className="text-xs text-slate-500">Registered Workers</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-2xl font-bold text-navy-900 dark:text-white">{stats.totalEmployers}</p>
                <p className="text-xs text-slate-500">Employers</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Popular Categories */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-navy-900 dark:text-white">Popular Categories</h2>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat}
              to={`/jobs?category=${encodeURIComponent(cat)}`}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-brand-500 hover:shadow-md transition flex items-center justify-between"
            >
              <span>{cat}</span>
              <ArrowRight className="h-4 w-4 text-brand-500" />
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Jobs (Real Data) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-navy-900 dark:text-white">Latest Open Jobs</h2>
          <Link to="/jobs" className="text-sm font-semibold text-brand-500 hover:underline">
            View all jobs →
          </Link>
        </div>

        <div className="mt-6">
          {loading ? (
            <LoadingSkeleton count={3} />
          ) : featuredJobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
              No active jobs posted yet. Employers can register and post a job in under 3 minutes!
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredJobs.map((job) => (
                <Link
                  key={job.id}
                  to={`/jobs/${job.id}`}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-brand-500 hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-brand-500/10 px-2.5 py-1 text-xs font-semibold text-brand-600 dark:text-blue-400">
                        {job.jobType}
                      </span>
                      <span className="text-xs text-slate-500">{job.workMode}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-navy-900 dark:text-white">{job.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {job.location?.area || job.location?.locality}, {job.location?.district}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
                    <span className="font-semibold text-navy-900 dark:text-white">
                      ₹{job.salary?.min}{job.salary?.max ? ` - ₹${job.salary.max}` : ''} / {job.salaryType}
                    </span>
                    <span className="text-brand-500 font-medium">View →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Benefits */}
      <section className="bg-slate-50 dark:bg-slate-900/50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
            <Users className="h-8 w-8 text-brand-500" />
            <h3 className="mt-4 text-xl font-bold text-navy-900 dark:text-white">For Workers</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Always free to apply — zero fee scams</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Matches by your registered area, taluk, or pincode</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Real-time application tracking & direct chat</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
            <Briefcase className="h-8 w-8 text-brand-500" />
            <h3 className="mt-4 text-xl font-bold text-navy-900 dark:text-white">For Employers</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Post part-time, daily-wage, or full-time jobs fast</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Atomic worker capacity tracking (auto-fills slots)</li>
              <li className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-emerald-500" /> Shortlist, confirm, and message candidates in one dashboard</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
