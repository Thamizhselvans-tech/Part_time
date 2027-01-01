import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Building2,
  BadgeCheck,
  Briefcase,
  FileText,
  Tags,
  CalendarCheck,
  Wallet,
  Flag,
  BarChart3,
  Bell,
  Shield,
  Settings,
  UserCircle,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Search,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/States';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BulkSelectionBar, exportToCsv } from '../components/AdminDataTable';

type AdminTab =
  | 'overview'
  | 'workers'
  | 'employers'
  | 'workerVerifications'
  | 'verifications'
  | 'jobs'
  | 'applications'
  | 'categories'
  | 'attendance'
  | 'payments'
  | 'complaints'
  | 'analytics'
  | 'notifications'
  | 'admins'
  | 'profile'
  | 'settings';

const SIDEBAR_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'workers', label: 'Workers', icon: Users },
  { id: 'employers', label: 'Employers', icon: Building2 },
  { id: 'workerVerifications', label: 'Worker Verification', icon: BadgeCheck },
  { id: 'verifications', label: 'Employer Verification', icon: BadgeCheck },
  { id: 'jobs', label: 'Job Management', icon: Briefcase },
  { id: 'applications', label: 'Applications', icon: FileText },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'complaints', label: 'Complaints', icon: Flag },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'admins', label: 'Admin Users', icon: Shield },
  { id: 'profile', label: 'Admin Profile', icon: UserCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminPortal: React.FC = () => {
  const { user, darkMode, toggleDarkMode, logout, refreshUser } = useAuth();
  const reduced = useReducedMotion();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [regIdQuery, setRegIdQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [analytics, setAnalytics] = useState<Record<string, unknown> | null>(null);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [workerVerifications, setWorkerVerifications] = useState<Array<Record<string, unknown>>>([]);
  const [verifications, setVerifications] = useState<Array<Record<string, unknown>>>([]);
  const [workerVerifyFilter, setWorkerVerifyFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [employerVerifyFilter, setEmployerVerifyFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [applications, setApplications] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [attendance, setAttendance] = useState<Array<Record<string, unknown>>>([]);
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [adminProfile, setAdminProfile] = useState<Record<string, unknown> | null>(null);

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals & Confirmation
  const [selectedProfile, setSelectedProfile] = useState<Record<string, unknown> | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    action: () => Promise<void>;
  } | null>(null);

  // User Add/Edit Modal
  const [userModal, setUserModal] = useState<{
    mode: 'add' | 'edit';
    role: 'worker' | 'employer';
    id?: string;
    name: string;
    email: string;
    phone: string;
    password: string;
    companyName: string;
  } | null>(null);

  // Job Edit Modal
  const [jobModal, setJobModal] = useState<{
    id: string;
    title: string;
    category: string;
    status: string;
    description: string;
  } | null>(null);

  // Category Form / Edit
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [newCategorySubs, setNewCategorySubs] = useState('');
  const [editingCategory, setEditingCategory] = useState<{
    id: string;
    name: string;
    description: string;
    subcategories: string;
    isActive: boolean;
  } | null>(null);

  // Notification Broadcast Form & CRUD
  const [notifForm, setNotifForm] = useState({ targetGroup: 'all_users', title: '', message: '', link: '' });
  const [editingNotif, setEditingNotif] = useState<{
    id: string;
    title: string;
    message: string;
    link: string;
  } | null>(null);

  // Admin Provision Form
  const [newAdminForm, setNewAdminForm] = useState({ name: '', email: '', phone: '+91', password: '' });

  // Admin Profile & Password Forms
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', profileImageUrl: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const getErrMsg = (err: unknown, fallback = 'Operation failed') =>
    (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || fallback;

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, uRes, wvRes, vRes, jRes, appRes, cRes, attRes, txRes, rRes, lRes, nRes, pRes] =
        await Promise.all([
          api.get('/admin/analytics'),
          api.get('/admin/users', { params: { limit: 50 } }),
          api.get('/admin/workers/verifications', { params: { limit: 50 } }),
          api.get('/admin/employers/verifications', { params: { limit: 50 } }),
          api.get('/admin/jobs', { params: { limit: 50 } }),
          api.get('/admin/applications', { params: { limit: 50 } }),
          api.get('/categories'),
          api.get('/admin/attendance', { params: { limit: 50 } }),
          api.get('/admin/transactions', { params: { limit: 50 } }),
          api.get('/admin/reports', { params: { limit: 50 } }),
          api.get('/admin/logs', { params: { limit: 50 } }),
          api.get('/admin/notifications'),
          api.get('/admin/profile'),
        ]);
      setAnalytics(aRes.data?.data?.analytics || null);
      setUsers(uRes.data?.data?.items || []);
      setWorkerVerifications(wvRes.data?.data?.items || []);
      setVerifications(vRes.data?.data?.items || []);
      setJobs(jRes.data?.data?.items || []);
      setApplications(appRes.data?.data?.items || []);
      setCategories(cRes.data?.data?.categories || []);
      setAttendance(attRes.data?.data?.items || []);
      setTransactions(txRes.data?.data?.items || []);
      setReports(rRes.data?.data?.items || []);
      setLogs(lRes.data?.data?.items || []);
      setNotifications(nRes.data?.data?.items || []);
      const prof = pRes.data?.data?.profile || null;
      setAdminProfile(prof);
      if (prof) {
        setProfileForm({
          name: String(prof.fullName || prof.name || ''),
          phone: String(prof.phoneNumber || prof.phone || ''),
          profileImageUrl: String(prof.profileImageUrl || ''),
        });
      }
    } catch {
      setError('Failed to load admin data from Firebase.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setSelectedIds([]);
  }, [activeTab]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = (rows: Array<Record<string, unknown>>) => {
    const ids = rows.map((r) => String(r.id));
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : ids);
  };

  const handleBulkUsers = (action: 'activate' | 'suspend' | 'delete') => {
    setConfirmState({
      open: true,
      title: `Confirm Bulk ${action.toUpperCase()}`,
      message: `Apply "${action}" to ${selectedIds.length} selected user(s)?`,
      action: async () => {
        try {
          await api.post('/admin/users/bulk', { userIds: selectedIds, action, reason: `Bulk ${action}` });
          showToast(`Bulk ${action} completed`);
          setSelectedIds([]);
          await loadAll();
        } catch (err) {
          showToast(getErrMsg(err), 'error');
        }
      },
    });
  };

  const handleSaveUserModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userModal) return;
    try {
      if (userModal.mode === 'add') {
        await api.post('/admin/users', userModal);
        showToast(`${userModal.role} created`);
      } else {
        await api.patch(`/admin/users/${userModal.id}`, {
          name: userModal.name,
          phone: userModal.phone,
        });
        showToast('User updated');
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleDeleteUser = (uid: string, label: string) => {
    setConfirmState({
      open: true,
      title: 'Delete User Account',
      message: `Are you sure you want to remove "${label}"?`,
      action: async () => {
        try {
          await api.delete(`/admin/users/${uid}`);
          showToast('User removed');
          loadAll();
        } catch (err) {
          showToast(getErrMsg(err), 'error');
        }
      },
    });
  };

  const toggleUserStatus = async (uid: string, currentStatus: string) => {
    const nextActive = currentStatus !== 'active';
    await api.patch(`/admin/users/${uid}/status`, {
      isActive: nextActive,
      reason: nextActive ? 'Reactivated by admin' : 'Suspended by admin',
    });
    showToast(nextActive ? 'User reactivated' : 'User suspended');
    loadAll();
  };

  const matchesVerificationBucket = (
    item: Record<string, unknown>,
    bucket: 'pending' | 'approved' | 'rejected'
  ) => {
    const st = String(item.verificationStatus || 'pending').toLowerCase();
    if (bucket === 'approved') return st === 'verified';
    if (bucket === 'rejected') return st === 'rejected';
    return st !== 'verified' && st !== 'rejected';
  };

  const handleVerifyEmployer = async (
    id: string,
    verificationStatus: 'verified' | 'rejected' | 'additional_docs_required',
    reason = ''
  ) => {
    await api.patch(`/admin/employers/${id}/verify`, { verificationStatus, reason });
    showToast(`Employer marked as ${verificationStatus}`);
    if (verificationStatus === 'verified') setEmployerVerifyFilter('approved');
    else if (verificationStatus === 'rejected') setEmployerVerifyFilter('rejected');
    loadAll();
  };

  const handleVerifyWorker = async (
    id: string,
    verificationStatus: 'verified' | 'rejected' | 'additional_docs_required',
    reason = ''
  ) => {
    await api.patch(`/admin/workers/${id}/verify`, { verificationStatus, reason });
    showToast(`Worker marked as ${verificationStatus}`);
    if (verificationStatus === 'verified') setWorkerVerifyFilter('approved');
    else if (verificationStatus === 'rejected') setWorkerVerifyFilter('rejected');
    loadAll();
  };

  const handleSaveJobModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobModal) return;
    try {
      await api.patch(`/admin/jobs/${jobModal.id}`, {
        title: jobModal.title,
        category: jobModal.category,
        status: jobModal.status,
        description: jobModal.description,
      });
      showToast('Job updated');
      setJobModal(null);
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleDeleteJob = (id: string, title: string) => {
    setConfirmState({
      open: true,
      title: 'Delete Job',
      message: `Permanently delete job "${title}"?`,
      action: async () => {
        await api.delete(`/admin/jobs/${id}`);
        showToast('Job deleted');
        loadAll();
      },
    });
  };

  const handleJobModeration = async (id: string, status: 'removed' | 'open') => {
    await api.patch(`/admin/jobs/${id}/status`, {
      status,
      reason: status === 'removed' ? 'Removed by admin' : 'Restored by admin',
    });
    showToast(`Job status updated to ${status}`);
    loadAll();
  };

  const handleUpdateAppStatus = async (id: string, status: string) => {
    await api.patch(`/admin/applications/${id}/status`, { status });
    showToast(`Application marked ${status}`);
    loadAll();
  };

  const handleDeleteApp = (id: string) => {
    setConfirmState({
      open: true,
      title: 'Remove Application',
      message: 'Delete this application record?',
      action: async () => {
        await api.delete(`/admin/applications/${id}`);
        showToast('Application removed');
        loadAll();
      },
    });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    const subcategories = newCategorySubs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await api.post('/admin/categories', {
      name: newCategory.trim(),
      description: newCategoryDesc.trim(),
      subcategories,
    });
    setNewCategory('');
    setNewCategoryDesc('');
    setNewCategorySubs('');
    showToast('Category created');
    loadAll();
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const subcategories = editingCategory.subcategories
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await api.patch(`/admin/categories/${editingCategory.id}`, {
      name: editingCategory.name,
      description: editingCategory.description,
      subcategories,
      isActive: editingCategory.isActive,
    });
    setEditingCategory(null);
    showToast('Category updated');
    loadAll();
  };

  const handleToggleCategory = async (cat: Record<string, unknown>) => {
    const nextActive = cat.isActive === false;
    await api.patch(`/admin/categories/${String(cat.id)}`, { isActive: nextActive });
    showToast(nextActive ? 'Category enabled' : 'Category disabled (historical jobs preserved)');
    loadAll();
  };

  const handleLookupByRegId = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = regIdQuery.trim();
    if (!q) return;
    try {
      const res = await api.get('/admin/users/lookup', { params: { q } });
      if (res.data?.data?.user) {
        setSelectedProfile(res.data.data.user as Record<string, unknown>);
      }
    } catch {
      showToast(`No user found for ID "${q}"`, 'error');
    }
  };

  const handleRemoveJobImage = async (jobId: string, imageUrl: string) => {
    setConfirmState({
      open: true,
      title: 'Remove Job Photo',
      message: 'Remove this inappropriate or unwanted job photo from the listing?',
      action: async () => {
        await api.delete(`/admin/jobs/${jobId}/images`, { data: { imageUrl } });
        showToast('Job photo removed');
        loadAll();
      },
    });
  };

  const handleDeleteCategory = (id: string, name: string) => {
    setConfirmState({
      open: true,
      title: 'Delete Category',
      message: `Attempt to delete category "${name}"? Active jobs using this category will block deletion.`,
      action: async () => {
        try {
          await api.delete(`/admin/categories/${id}`);
          showToast('Category deleted');
          loadAll();
        } catch (err) {
          showToast(getErrMsg(err), 'error');
        }
      },
    });
  };

  const handleCorrectAttendance = async (id: string, status: string) => {
    await api.patch(`/admin/attendance/${id}`, { status, notes: 'Corrected by admin' });
    showToast('Attendance updated with audit log');
    loadAll();
  };

  const handleUpdatePayment = async (id: string, paymentStatus: string) => {
    await api.patch(`/admin/transactions/${id}`, { paymentStatus });
    showToast(`Payment status updated to ${paymentStatus}`);
    loadAll();
  };

  const handleResolveReport = async (id: string, status: 'resolved' | 'dismissed' | 'open') => {
    await api.patch(`/admin/reports/${id}`, {
      status,
      resolution: `Updated to ${status} by administrator`,
    });
    showToast(`Complaint marked ${status}`);
    loadAll();
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/notifications', notifForm);
      setNotifForm({ targetGroup: 'all_users', title: '', message: '', link: '' });
      showToast(`Notification sent to ${res.data?.data?.sentCount || 0} user(s)`);
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleUpdateNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotif) return;
    try {
      await api.patch(`/admin/notifications/${editingNotif.id}`, {
        title: editingNotif.title,
        message: editingNotif.message,
        link: editingNotif.link,
      });
      showToast('Notification updated');
      setEditingNotif(null);
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleDeleteNotification = (id: string, title: string) => {
    setConfirmState({
      open: true,
      title: 'Delete Notification',
      message: `Delete "${title}" for all recipients?`,
      action: async () => {
        await api.delete(`/admin/notifications/${id}`);
        showToast('Notification deleted');
        loadAll();
      },
    });
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/admins', newAdminForm);
      setNewAdminForm({ name: '', email: '', phone: '+91', password: '' });
      showToast('New admin user provisioned');
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/admin/profile', profileForm);
      await refreshUser();
      showToast('Admin profile saved');
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('New password and confirmation do not match', 'error');
      return;
    }
    try {
      await api.post('/admin/profile/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated successfully');
      loadAll();
    } catch (err) {
      showToast(getErrMsg(err), 'error');
    }
  };

  const handleLogoutAll = async () => {
    await api.post('/admin/profile/logout-all');
    showToast('Signed out from all other sessions');
  };

  const workers = users.filter((u) => u.role === 'worker');
  const employers = users.filter((u) => u.role === 'employer');
  const admins = users.filter((u) => u.role === 'admin');
  const pendingVerifications = verifications.filter((v) => v.verificationStatus !== 'verified').length;

  const filterBySearch = (list: Array<Record<string, unknown>>) => {
    if (!searchTerm.trim()) return list;
    const q = searchTerm.toLowerCase();
    return list.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ duration: reduced ? 0 : 0.2 }}
        className="sticky top-0 h-screen shrink-0 border-r border-slate-200 dark:border-slate-800 bg-[#142B5E] text-white flex flex-col justify-between overflow-y-auto"
      >
        <div>
          <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="WorkConnect Logo"
                className="h-9 w-9 rounded-lg object-cover shrink-0"
              />
              {!collapsed && (
                <div>
                  <p className="font-bold text-base tracking-tight">WorkConnect</p>
                  <p className="text-[11px] text-blue-200">Admin Console</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Toggle sidebar"
              className="rounded-lg p-1.5 hover:bg-white/10 transition"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav className="p-2 space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active ? 'bg-[#2563EB] text-white shadow-sm' : 'text-blue-100 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-2 border-t border-white/10">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-200 hover:bg-red-500/20 transition"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-1.5 w-full sm:w-80">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button onClick={() => setActiveTab('profile')} className="text-right hover:opacity-80">
              <p className="text-xs font-semibold">{user?.name}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={reduced ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mb-4 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow ${
                  toast.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#16A34A]'
                }`}
              >
                {toast.msg}
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
            <LoadingSkeleton count={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadAll} />
          ) : (
            <motion.div
              key={activeTab}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {activeTab === 'overview' && analytics && (
                <>
                  <h1 className="text-2xl font-bold text-[#142B5E] dark:text-white">Platform Overview</h1>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Workers', val: Number(analytics.totalWorkers || 0) },
                      { label: 'Verified Workers', val: Number(analytics.verifiedWorkers || 0) },
                      { label: 'Pending Worker Verifications', val: Number(analytics.pendingWorkerVerifications || 0) },
                      { label: 'Total Employers', val: Number(analytics.totalEmployers || 0) },
                      { label: 'Verified Employers', val: Number(analytics.verifiedEmployers || 0) },
                      { label: 'Pending Employer Verifications', val: Number(analytics.pendingEmployerVerifications || pendingVerifications) },
                      { label: 'Active Jobs', val: Number(analytics.activeJobs || 0) },
                      { label: 'Total Applications', val: Number(analytics.totalApplications || 0) },
                      { label: 'Confirmed Workers', val: Number(analytics.confirmedWorkers || 0) },
                      { label: 'Completed Jobs', val: Number(analytics.completedJobs || 0) },
                      { label: 'Open Complaints', val: Number(analytics.openReports || 0) },
                    ].map((card) => (
                      <div key={card.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
                        <p className="text-2xl font-bold text-[#2563EB]">{card.val}</p>
                        <p className="text-xs text-slate-500 mt-1">{card.label}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {(activeTab === 'workers' || activeTab === 'employers') && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h1 className="text-xl font-bold capitalize">{activeTab} Management</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <form onSubmit={handleLookupByRegId} className="flex items-center gap-1.5">
                        <input
                          value={regIdQuery}
                          onChange={(e) => setRegIdQuery(e.target.value)}
                          placeholder="Search by Reg. ID (e.g. WC-W-...)"
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs w-56"
                        />
                        <button type="submit" className="rounded-xl border border-[#2563EB] px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
                          Find ID
                        </button>
                      </form>
                      <button
                        onClick={() =>
                          setUserModal({
                            mode: 'add',
                            role: activeTab === 'workers' ? 'worker' : 'employer',
                            name: '',
                            email: '',
                            phone: '+91',
                            password: '',
                            companyName: '',
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <Plus className="h-4 w-4" /> Add {activeTab === 'workers' ? 'Worker' : 'Employer'}
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const rows = filterBySearch(activeTab === 'workers' ? workers : employers);
                    return (
                      <>
                        <BulkSelectionBar
                          selectedCount={selectedIds.length}
                          onClear={() => setSelectedIds([])}
                          onExport={() =>
                            exportToCsv(
                              `${activeTab}.csv`,
                              rows.filter((r) => selectedIds.includes(String(r.id)))
                            )
                          }
                          actions={[
                            { label: 'Bulk Activate', onClick: () => handleBulkUsers('activate'), variant: 'primary' },
                            { label: 'Bulk Suspend', onClick: () => handleBulkUsers('suspend'), variant: 'neutral' },
                            { label: 'Bulk Delete', onClick: () => handleBulkUsers('delete'), variant: 'danger' },
                          ]}
                        />
                        {rows.length === 0 ? (
                          <EmptyState title="No users found" description="No matching records." />
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                  <th className="py-2 pr-3">
                                    <input
                                      type="checkbox"
                                      checked={rows.length > 0 && rows.every((r) => selectedIds.includes(String(r.id)))}
                                      onChange={() => toggleSelectAll(rows)}
                                    />
                                  </th>
                                  <th className="py-2">Reg. ID</th>
                                  <th className="py-2">Name</th>
                                  <th className="py-2">Email</th>
                                  <th className="py-2">Phone</th>
                                  <th className="py-2">Status</th>
                                  <th className="py-2 text-right">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((u) => {
                                  const uid = String(u.id);
                                  const st = String(u.accountStatus || 'active');
                                  const name = String(u.fullName || u.name || u.businessName || 'Unnamed');
                                  const regId = String(u.registrationId || uid.slice(0, 8).toUpperCase());
                                  return (
                                    <tr key={uid} className="border-b border-slate-100 dark:border-slate-800">
                                      <td className="py-3 pr-3">
                                        <input
                                          type="checkbox"
                                          checked={selectedIds.includes(uid)}
                                          onChange={() => toggleSelect(uid)}
                                        />
                                      </td>
                                      <td className="py-3 font-mono text-xs font-semibold text-[#2563EB]">{regId}</td>
                                      <td className="py-3 font-medium">{name}</td>
                                      <td className="py-3">{String(u.email)}</td>
                                      <td className="py-3">{String(u.phoneNumber || u.phone)}</td>
                                      <td className="py-3">
                                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st === 'active' ? 'bg-emerald-100 text-[#16A34A]' : 'bg-red-100 text-[#DC2626]'}`}>
                                          {st}
                                        </span>
                                      </td>
                                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                                        <button
                                          onClick={() => setSelectedProfile(u)}
                                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                                        >
                                          View
                                        </button>
                                        <button
                                          onClick={() =>
                                            setUserModal({
                                              mode: 'edit',
                                              role: u.role === 'employer' ? 'employer' : 'worker',
                                              id: uid,
                                              name,
                                              email: String(u.email),
                                              phone: String(u.phoneNumber || u.phone || ''),
                                              password: '',
                                              companyName: '',
                                            })
                                          }
                                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          onClick={() => toggleUserStatus(uid, st)}
                                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                                        >
                                          {st === 'active' ? 'Suspend' : 'Activate'}
                                        </button>
                                        <button
                                          onClick={() => handleDeleteUser(uid, name)}
                                          className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white"
                                        >
                                          Delete
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {activeTab === 'workerVerifications' && (() => {
                const filteredAll = filterBySearch(workerVerifications);
                const pendingCount = filteredAll.filter((w) => matchesVerificationBucket(w, 'pending')).length;
                const approvedCount = filteredAll.filter((w) => matchesVerificationBucket(w, 'approved')).length;
                const rejectedCount = filteredAll.filter((w) => matchesVerificationBucket(w, 'rejected')).length;
                const visibleList = filteredAll.filter((w) => matchesVerificationBucket(w, workerVerifyFilter));
                return (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <h1 className="text-xl font-bold">Worker Verification</h1>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { id: 'pending', label: `Pending / New (${pendingCount})`, activeClass: 'bg-[#2563EB] text-white' },
                            { id: 'approved', label: `Approved (${approvedCount})`, activeClass: 'bg-[#16A34A] text-white' },
                            { id: 'rejected', label: `Rejected (${rejectedCount})`, activeClass: 'bg-[#DC2626] text-white' },
                          ] as const
                        ).map((sub) => (
                          <button
                            key={sub.id}
                            onClick={() => setWorkerVerifyFilter(sub.id)}
                            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                              workerVerifyFilter === sub.id
                                ? sub.activeClass
                                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {visibleList.length === 0 ? (
                      <EmptyState
                        title={`No ${workerVerifyFilter} worker profiles`}
                        description={
                          workerVerifyFilter === 'pending'
                            ? 'New worker registrations awaiting verification will appear here.'
                            : `No ${workerVerifyFilter} workers yet.`
                        }
                      />
                    ) : (
                      <div className="space-y-3">
                        {visibleList.map((w) => (
                          <div key={String(w.id)} className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div>
                              <p className="font-semibold">{String(w.fullName || 'Worker')}</p>
                              <p className="text-xs text-slate-500">
                                {w.registrationId ? `${String(w.registrationId)} · ` : ''}
                                {String(w.email || '')} · {String(w.phoneNumber || '')} · Status:{' '}
                                <span className="font-semibold uppercase text-[#2563EB]">{String(w.verificationStatus || 'pending')}</span>
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button onClick={() => setSelectedProfile(w)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold">View Profile</button>
                              {workerVerifyFilter !== 'approved' && (
                                <button onClick={() => handleVerifyWorker(String(w.id), 'verified')} className="rounded-lg bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white">Approve</button>
                              )}
                              {workerVerifyFilter === 'pending' && (
                                <button onClick={() => handleVerifyWorker(String(w.id), 'additional_docs_required', 'Please upload clearer ID')} className="rounded-lg bg-[#F59E0B] px-3 py-1 text-xs font-semibold text-white">Request Docs</button>
                              )}
                              {workerVerifyFilter !== 'rejected' && (
                                <button onClick={() => handleVerifyWorker(String(w.id), 'rejected', 'Verification rejected by admin')} className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white">Reject</button>
                              )}
                              <button
                                onClick={() => handleDeleteUser(String(w.userId || w.id), String(w.fullName || 'Worker'))}
                                className="rounded-lg bg-slate-800 dark:bg-slate-700 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-900"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {activeTab === 'verifications' && (() => {
                const filteredAll = filterBySearch(verifications);
                const pendingCount = filteredAll.filter((v) => matchesVerificationBucket(v, 'pending')).length;
                const approvedCount = filteredAll.filter((v) => matchesVerificationBucket(v, 'approved')).length;
                const rejectedCount = filteredAll.filter((v) => matchesVerificationBucket(v, 'rejected')).length;
                const visibleList = filteredAll.filter((v) => matchesVerificationBucket(v, employerVerifyFilter));
                return (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <h1 className="text-xl font-bold">Employer Verification</h1>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { id: 'pending', label: `Pending / New (${pendingCount})`, activeClass: 'bg-[#2563EB] text-white' },
                            { id: 'approved', label: `Approved (${approvedCount})`, activeClass: 'bg-[#16A34A] text-white' },
                            { id: 'rejected', label: `Rejected (${rejectedCount})`, activeClass: 'bg-[#DC2626] text-white' },
                          ] as const
                        ).map((sub) => (
                          <button
                            key={sub.id}
                            onClick={() => setEmployerVerifyFilter(sub.id)}
                            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                              employerVerifyFilter === sub.id
                                ? sub.activeClass
                                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {visibleList.length === 0 ? (
                      <EmptyState
                        title={`No ${employerVerifyFilter} employer profiles`}
                        description={
                          employerVerifyFilter === 'pending'
                            ? 'New employer registrations awaiting verification will appear here.'
                            : `No ${employerVerifyFilter} employers yet.`
                        }
                      />
                    ) : (
                      <div className="space-y-3">
                        {visibleList.map((v) => (
                          <div key={String(v.id)} className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div>
                              <p className="font-semibold">{String(v.businessName || v.companyName)}</p>
                              <p className="text-xs text-slate-500">
                                {v.registrationId ? `${String(v.registrationId)} · ` : ''}
                                Owner: {String(v.ownerName || '')} · Status:{' '}
                                <span className="font-semibold uppercase text-[#2563EB]">{String(v.verificationStatus || 'pending')}</span>
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button onClick={() => setSelectedProfile(v)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold">View Business</button>
                              {employerVerifyFilter !== 'approved' && (
                                <button onClick={() => handleVerifyEmployer(String(v.id), 'verified')} className="rounded-lg bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white">Approve</button>
                              )}
                              {employerVerifyFilter === 'pending' && (
                                <button onClick={() => handleVerifyEmployer(String(v.id), 'additional_docs_required', 'Please upload business registration')} className="rounded-lg bg-[#F59E0B] px-3 py-1 text-xs font-semibold text-white">Request Docs</button>
                              )}
                              {employerVerifyFilter !== 'rejected' && (
                                <button onClick={() => handleVerifyEmployer(String(v.id), 'rejected', 'Verification rejected by admin')} className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white">Reject</button>
                              )}
                              <button
                                onClick={() => handleDeleteUser(String(v.userId || v.id), String(v.businessName || v.companyName || 'Employer'))}
                                className="rounded-lg bg-slate-800 dark:bg-slate-700 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-900"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {activeTab === 'jobs' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h1 className="text-xl font-bold">Job Management</h1>
                    <button
                      onClick={() => exportToCsv('jobs.csv', filterBySearch(jobs))}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                    >
                      Export CSV
                    </button>
                  </div>
                  {filterBySearch(jobs).length === 0 ? (
                    <EmptyState title="No jobs" description="No job postings found." />
                  ) : (
                    <div className="space-y-3">
                      {filterBySearch(jobs).map((j) => {
                        const jobImages = Array.isArray(j.images) ? (j.images as string[]).filter(Boolean) : [];
                        return (
                        <div key={String(j.id)} className="border-b border-slate-100 dark:border-slate-800 pb-3 text-sm space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <p className="font-semibold">{String(j.title)}</p>
                            <p className="text-xs text-slate-500">
                              {String(j.category)} · {String(j.status)} · {jobImages.length} photo{jobImages.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                setJobModal({
                                  id: String(j.id),
                                  title: String(j.title),
                                  category: String(j.category),
                                  status: String(j.status),
                                  description: String(j.description || ''),
                                })
                              }
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleJobModeration(String(j.id), j.status === 'removed' ? 'open' : 'removed')}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                            >
                              {j.status === 'removed' ? 'Restore' : 'Remove'}
                            </button>
                            <button
                              onClick={() => handleDeleteJob(String(j.id), String(j.title))}
                              className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                        {jobImages.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {jobImages.map((imgUrl, idx) => (
                              <div key={`${imgUrl}-${idx}`} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                                <a href={imgUrl} target="_blank" rel="noreferrer">
                                  <img src={imgUrl} alt={`Job ${idx + 1}`} className="h-16 w-24 object-cover" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveJobImage(String(j.id), imgUrl)}
                                  className="absolute bottom-1 right-1 rounded bg-[#DC2626]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'applications' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <h1 className="text-xl font-bold mb-4">Applications ({applications.length})</h1>
                  {filterBySearch(applications).length === 0 ? (
                    <EmptyState title="No applications" description="No worker applications yet." />
                  ) : (
                    filterBySearch(applications).map((a) => (
                      <div key={String(a.id)} className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <div>
                          <span className="font-medium">Job: {String(a.jobId)} · Worker: {String(a.workerId)}</span>
                          <span className="ml-2 font-semibold uppercase text-xs text-[#2563EB]">{String(a.status)}</span>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleUpdateAppStatus(String(a.id), 'accepted')} className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white">Approve</button>
                          <button onClick={() => handleUpdateAppStatus(String(a.id), 'rejected')} className="rounded-lg bg-[#F59E0B] px-2.5 py-1 text-xs font-semibold text-white">Reject</button>
                          <button onClick={() => handleDeleteApp(String(a.id))} className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white">Delete</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'categories' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <h1 className="text-xl font-bold">Categories & Subcategories Management</h1>
                  <form onSubmit={handleAddCategory} className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <input
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder="Category name"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                    />
                    <input
                      value={newCategoryDesc}
                      onChange={(e) => setNewCategoryDesc(e.target.value)}
                      placeholder="Description"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                    />
                    <input
                      value={newCategorySubs}
                      onChange={(e) => setNewCategorySubs(e.target.value)}
                      placeholder="Subcategories (comma-separated)"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                    />
                    <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">Add Category</button>
                  </form>

                  {editingCategory && (
                    <form onSubmit={handleSaveCategory} className="grid grid-cols-1 md:grid-cols-4 gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                      <input
                        value={editingCategory.name}
                        onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                        placeholder="Category name"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm"
                      />
                      <input
                        value={editingCategory.description}
                        onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })}
                        placeholder="Description"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm"
                      />
                      <input
                        value={editingCategory.subcategories}
                        onChange={(e) => setEditingCategory({ ...editingCategory, subcategories: e.target.value })}
                        placeholder="Subcategories (comma-separated)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm"
                      />
                      <div className="flex items-center gap-2">
                        <button type="submit" className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white">Save</button>
                        <button type="button" onClick={() => setEditingCategory(null)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Cancel</button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2">
                    {categories.map((c) => {
                      const subs = Array.isArray(c.subcategories) ? (c.subcategories as string[]) : [];
                      const active = c.isActive !== false;
                      return (
                      <div key={String(c.id)} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 py-3 text-sm gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{String(c.name)}</p>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                              {active ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          {c.description ? <p className="text-xs text-slate-500 mt-0.5">{String(c.description)}</p> : null}
                          {subs.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {subs.map((s) => (
                                <span key={s} className="rounded-md bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[11px] text-[#2563EB] dark:text-blue-300">
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleToggleCategory(c)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                          >
                            {active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            onClick={() =>
                              setEditingCategory({
                                id: String(c.id),
                                name: String(c.name),
                                description: String(c.description || ''),
                                subcategories: subs.join(', '),
                                isActive: active,
                              })
                            }
                            className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(String(c.id), String(c.name))}
                            className="rounded-lg bg-[#DC2626] p-1.5 text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'attendance' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <h1 className="text-xl font-bold mb-4">Attendance Records</h1>
                  {attendance.length === 0 ? (
                    <EmptyState title="No attendance records" description="Attendance logs appear here once employers mark shift attendance." />
                  ) : (
                    attendance.map((a) => (
                      <div key={String(a.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <span>Job {String(a.jobId)} · Worker {String(a.workerId)} · <strong>{String(a.status)}</strong></span>
                        <div className="flex gap-2">
                          <button onClick={() => handleCorrectAttendance(String(a.id), 'verified')} className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white">Mark Verified</button>
                          <button onClick={() => handleCorrectAttendance(String(a.id), 'absent')} className="rounded-lg bg-[#F59E0B] px-2.5 py-1 text-xs font-semibold text-white">Mark Absent</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'payments' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <h1 className="text-xl font-bold mb-4">Payment Tracking</h1>
                  {transactions.length === 0 ? (
                    <EmptyState title="No payment records" description="Employer payment tracking records appear here." />
                  ) : (
                    transactions.map((t) => (
                      <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <span>Job {String(t.jobId)} · ₹{String(t.amount)} · <strong>{String(t.paymentStatus)}</strong></span>
                        <div className="flex gap-2">
                          <button onClick={() => handleUpdatePayment(String(t.id), 'paid')} className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white">Mark Paid</button>
                          <button onClick={() => handleUpdatePayment(String(t.id), 'disputed')} className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white">Disputed</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'complaints' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <h1 className="text-xl font-bold mb-4">Complaints & Reports</h1>
                  {reports.length === 0 ? (
                    <EmptyState title="No complaints" description="No open reports or complaints." />
                  ) : (
                    reports.map((r) => (
                      <div key={String(r.id)} className="flex flex-wrap justify-between items-center gap-3 py-3 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <div>
                          <p className="font-semibold">{String(r.reason)} ({String(r.status)})</p>
                          <p className="text-xs text-slate-500">{String(r.description)}</p>
                        </div>
                        <div className="flex gap-2">
                          {r.status !== 'resolved' ? (
                            <button onClick={() => handleResolveReport(String(r.id), 'resolved')} className="rounded-lg bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white">Resolve</button>
                          ) : (
                            <button onClick={() => handleResolveReport(String(r.id), 'open')} className="rounded-lg bg-[#F59E0B] px-3 py-1 text-xs font-semibold text-white">Reopen</button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'analytics' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="text-2xl font-bold text-[#142B5E] dark:text-white">Reports & Platform Analytics</h1>
                    <button
                      onClick={() => exportToCsv('audit-logs.csv', filterBySearch(logs))}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                    >
                      Export Logs CSV
                    </button>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
                      <h2 className="text-base font-bold text-[#142B5E] dark:text-white mb-4">Platform Overview Graph</h2>
                      {(() => {
                        const bars = [
                          { label: 'Workers', val: Number(analytics?.totalWorkers || 0), color: '#2563EB' },
                          { label: 'Verified W.', val: Number(analytics?.verifiedWorkers || 0), color: '#16A34A' },
                          { label: 'Employers', val: Number(analytics?.totalEmployers || 0), color: '#142B5E' },
                          { label: 'Verified E.', val: Number(analytics?.verifiedEmployers || 0), color: '#0EA5E9' },
                          { label: 'Active Jobs', val: Number(analytics?.activeJobs || 0), color: '#F59E0B' },
                          { label: 'Apps', val: Number(analytics?.totalApplications || 0), color: '#7C3AED' },
                        ];
                        const maxVal = Math.max(1, ...bars.map((b) => b.val));
                        return (
                          <div className="flex items-end justify-between gap-3 h-52 pt-4 border-b border-slate-200 dark:border-slate-800">
                            {bars.map((b) => (
                              <div key={b.label} className="flex-1 flex flex-col items-center justify-end h-full">
                                <span className="text-xs font-bold mb-1">{b.val}</span>
                                <motion.div
                                  initial={reduced ? false : { height: 0 }}
                                  animate={{ height: `${Math.max(Math.round((b.val / maxVal) * 100), 6)}%` }}
                                  transition={{ duration: 0.45 }}
                                  style={{ backgroundColor: b.color }}
                                  className="w-full max-w-[40px] rounded-t-lg"
                                />
                                <span className="mt-2 text-[11px] font-medium text-slate-500 text-center truncate w-full">{b.label}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
                      <h2 className="text-base font-bold text-[#142B5E] dark:text-white">Jobs & Applications Distribution</h2>
                      {Object.entries((analytics?.jobsByType as Record<string, number>) || {}).map(([k, v]) => {
                        const pct = Math.round((v / Math.max(1, Number(analytics?.totalJobs || 1))) * 100);
                        return (
                          <div key={k} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium"><span className="capitalize">{k}</span><span>{v} ({pct}%)</span></div>
                            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <motion.div initial={reduced ? false : { width: 0 }} animate={{ width: `${pct}%` }} className="h-full rounded-full bg-[#2563EB]" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
                    <h2 className="text-lg font-bold mb-4">Admin Audit Logs Table ({filterBySearch(logs).length})</h2>
                    {filterBySearch(logs).length === 0 ? (
                      <EmptyState title="No audit logs yet" description="Admin actions are automatically logged here." />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2 pr-4">Timestamp</th>
                              <th className="py-2 pr-4">Action</th>
                              <th className="py-2 pr-4">Module</th>
                              <th className="py-2 pr-4">Target ID</th>
                              <th className="py-2">Details</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filterBySearch(logs).map((l) => (
                              <tr key={String(l.id)} className="border-b border-slate-100 dark:border-slate-800 text-xs">
                                <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">{l.createdAt ? new Date(String(l.createdAt)).toLocaleString() : '—'}</td>
                                <td className="py-3 pr-4"><span className="rounded-full bg-blue-50 dark:bg-blue-950/50 px-2.5 py-0.5 font-semibold text-[#2563EB]">{String(l.action)}</span></td>
                                <td className="py-3 pr-4 capitalize">{String(l.module || l.targetType || '—')}</td>
                                <td className="py-3 pr-4 font-mono">{String(l.targetId)}</td>
                                <td className="py-3 text-slate-500">{l.details ? JSON.stringify(l.details) : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                  <h1 className="text-xl font-bold">Notifications Center</h1>
                  <form onSubmit={handleSendNotification} className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
                    <h2 className="text-sm font-bold">Send Broadcast Notification</h2>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <select
                        value={notifForm.targetGroup}
                        onChange={(e) => setNotifForm({ ...notifForm, targetGroup: e.target.value })}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      >
                        <option value="all_users">All Workers & Employers</option>
                        <option value="all_workers">All Workers</option>
                        <option value="all_employers">All Employers</option>
                      </select>
                      <input
                        required
                        placeholder="Notification title"
                        value={notifForm.title}
                        onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      placeholder="Notification message..."
                      value={notifForm.message}
                      onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Optional App Update / Action Link (https://...)"
                      value={notifForm.link}
                      onChange={(e) => setNotifForm({ ...notifForm, link: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                    />
                    <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Send Notification</button>
                  </form>

                  <div className="space-y-3">
                    <h2 className="text-sm font-bold">Sent Notifications ({notifications.length})</h2>
                    {notifications.length === 0 ? (
                      <EmptyState title="No sent notifications" description="Broadcast notifications you send will appear here." />
                    ) : (
                      notifications.map((n) => {
                        const nId = String(n.id);
                        const isEditing = editingNotif?.id === nId;
                        return (
                          <div key={nId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                            {isEditing ? (
                              <form onSubmit={handleUpdateNotification} className="space-y-2">
                                <input
                                  required
                                  value={editingNotif.title}
                                  onChange={(e) => setEditingNotif({ ...editingNotif, title: e.target.value })}
                                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                                />
                                <textarea
                                  required
                                  rows={2}
                                  value={editingNotif.message}
                                  onChange={(e) => setEditingNotif({ ...editingNotif, message: e.target.value })}
                                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm"
                                />
                                <input
                                  type="url"
                                  placeholder="Optional Link (https://...)"
                                  value={editingNotif.link}
                                  onChange={(e) => setEditingNotif({ ...editingNotif, link: e.target.value })}
                                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                                />
                                <div className="flex gap-2">
                                  <button type="submit" className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white">Save</button>
                                  <button type="button" onClick={() => setEditingNotif(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold">Cancel</button>
                                </div>
                              </form>
                            ) : (
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-semibold text-sm">{String(n.title || 'Notification')}</p>
                                    <span className="rounded-full bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                                      {String(n.targetGroup || 'all_users')} · {Number(n.recipientCount || 1)} recipient(s)
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300">{String(n.message || '')}</p>
                                  {n.link ? (
                                    <a
                                      href={String(n.link)}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-block text-xs font-semibold text-[#2563EB] underline break-all"
                                    >
                                      {String(n.link)}
                                    </a>
                                  ) : null}
                                  {n.createdAt ? (
                                    <p className="text-[11px] text-slate-400">
                                      {new Date(String(n.createdAt)).toLocaleString()}
                                    </p>
                                  ) : null}
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() =>
                                      setEditingNotif({
                                        id: nId,
                                        title: String(n.title || ''),
                                        message: String(n.message || ''),
                                        link: String(n.link || ''),
                                      })
                                    }
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteNotification(nId, String(n.title || 'Notification'))}
                                    className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <div key={String(n.id)} className="py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <p className="font-semibold">{String(n.title)}</p>
                        <p className="text-xs text-slate-500">{String(n.message)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'admins' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                  <h1 className="text-xl font-bold">Admin Users Management</h1>
                  <form onSubmit={handleCreateAdmin} className="grid sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
                    <input required placeholder="Full Name" value={newAdminForm.name} onChange={(e) => setNewAdminForm({ ...newAdminForm, name: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
                    <input required type="email" placeholder="Admin Email" value={newAdminForm.email} onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
                    <input required type="password" placeholder="Password (min 8)" value={newAdminForm.password} onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
                    <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Provision Admin</button>
                  </form>

                  <div className="space-y-2">
                    {admins.map((a) => (
                      <div key={String(a.id)} className="flex justify-between items-center py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm">
                        <div>
                          <p className="font-semibold">{String(a.fullName || a.name)}</p>
                          <p className="text-xs text-slate-500">{String(a.email)} · {String(a.accountStatus || 'active')}</p>
                        </div>
                        {String(a.id) !== user?.id && (
                          <button
                            onClick={() => toggleUserStatus(String(a.id), String(a.accountStatus || 'active'))}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                          >
                            {a.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'profile' && adminProfile && (
                <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <h1 className="text-xl font-bold text-[#142B5E] dark:text-white">Admin Profile Management</h1>
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 text-xs">
                    <div><span className="text-slate-500">Admin ID:</span> <strong className="font-mono">{String(adminProfile.id)}</strong></div>
                    <div><span className="text-slate-500">Role:</span> <strong className="uppercase">{String(adminProfile.role)}</strong></div>
                    <div><span className="text-slate-500">Email:</span> <strong>{String(adminProfile.email)}</strong></div>
                    <div><span className="text-slate-500">Status:</span> <strong className="text-[#16A34A] uppercase">{String(adminProfile.accountStatus || 'active')}</strong></div>
                  </div>
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Full Name</label>
                      <input required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Phone Number</label>
                      <input required value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Profile Photo URL</label>
                      <input value={profileForm.profileImageUrl} onChange={(e) => setProfileForm({ ...profileForm, profileImageUrl: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white">Save Profile Changes</button>
                      <button type="button" onClick={loadAll} className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold">Cancel</button>
                    </div>
                  </form>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="max-w-2xl space-y-6">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                    <h1 className="text-xl font-bold text-[#142B5E] dark:text-white">Password Management</h1>
                    <form onSubmit={handleChangePassword} className="space-y-3">
                      <input required type="password" placeholder="Current Password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                      <input required type="password" placeholder="New Password (min 8 characters)" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                      <input required type="password" placeholder="Confirm New Password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                      <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white">Update Password</button>
                    </form>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                    <h2 className="text-lg font-bold">Account Security & Preferences</h2>
                    <div className="flex flex-wrap gap-3">
                      <button onClick={toggleDarkMode} className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold">
                        Theme: {darkMode ? 'Dark' : 'Light'} (Toggle)
                      </button>
                      <button onClick={handleLogoutAll} className="rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white">
                        Sign Out All Sessions
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* User Add/Edit Modal */}
          {userModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <form onSubmit={handleSaveUserModal} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-3 border border-slate-200 dark:border-slate-800">
                <h2 className="text-lg font-bold capitalize">{userModal.mode} {userModal.role}</h2>
                <input required placeholder="Full Name" value={userModal.name} onChange={(e) => setUserModal({ ...userModal, name: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                {userModal.mode === 'add' && (
                  <>
                    <input required type="email" placeholder="Email" value={userModal.email} onChange={(e) => setUserModal({ ...userModal, email: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    <input required type="password" placeholder="Password" value={userModal.password} onChange={(e) => setUserModal({ ...userModal, password: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    {userModal.role === 'employer' && (
                      <input placeholder="Business Name" value={userModal.companyName} onChange={(e) => setUserModal({ ...userModal, companyName: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                    )}
                  </>
                )}
                <input required placeholder="Phone" value={userModal.phone} onChange={(e) => setUserModal({ ...userModal, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setUserModal(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
                  <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save</button>
                </div>
              </form>
            </div>
          )}

          {/* Job Edit Modal */}
          {jobModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <form onSubmit={handleSaveJobModal} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-3 border border-slate-200 dark:border-slate-800">
                <h2 className="text-lg font-bold">Edit Job</h2>
                <input required value={jobModal.title} onChange={(e) => setJobModal({ ...jobModal, title: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                <input required value={jobModal.category} onChange={(e) => setJobModal({ ...jobModal, category: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                <select value={jobModal.status} onChange={(e) => setJobModal({ ...jobModal, status: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
                  <option value="open">open</option>
                  <option value="filled">filled</option>
                  <option value="completed">completed</option>
                  <option value="closed">closed</option>
                  <option value="removed">removed</option>
                </select>
                <textarea rows={3} value={jobModal.description} onChange={(e) => setJobModal({ ...jobModal, description: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setJobModal(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
                  <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save</button>
                </div>
              </form>
            </div>
          )}

          {/* Profile View Modal */}
          <AnimatePresence>
            {selectedProfile && (
              <motion.div
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              >
                <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-200 dark:border-slate-800 space-y-3 max-h-[85vh] overflow-y-auto">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#142B5E] dark:text-white">
                      {String(selectedProfile.fullName || selectedProfile.businessName || selectedProfile.companyName || 'Profile Details')}
                    </h2>
                    <button onClick={() => setSelectedProfile(null)} className="rounded-lg px-2.5 py-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800">Close</button>
                  </div>
                  <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                    {selectedProfile.registrationId ? (
                      <p><strong>Registration ID:</strong> <span className="font-mono text-[#2563EB] font-semibold">{String(selectedProfile.registrationId)}</span></p>
                    ) : null}
                    <p><strong>Name:</strong> {String(selectedProfile.fullName || selectedProfile.name || selectedProfile.businessName || 'N/A')}</p>
                    <p><strong>Account Status:</strong> {String(selectedProfile.accountStatus || 'active')}</p>
                    <p><strong>Verification Status:</strong> {String(selectedProfile.verificationStatus || 'pending')}</p>
                    {selectedProfile.createdAt ? (
                      <p><strong>Registered On:</strong> {new Date(String(selectedProfile.createdAt)).toLocaleString()}</p>
                    ) : null}
                    {selectedProfile.rejectionReason ? <p><strong>Rejection Reason:</strong> {String(selectedProfile.rejectionReason)}</p> : null}
                    {selectedProfile.email ? <p><strong>Email:</strong> {String(selectedProfile.email)}</p> : null}
                    {selectedProfile.phoneNumber ? <p><strong>Phone:</strong> {String(selectedProfile.phoneNumber)}</p> : null}
                    {selectedProfile.whatsappNumber ? <p><strong>WhatsApp:</strong> {String(selectedProfile.whatsappNumber)}</p> : null}
                    <p><strong>Location:</strong> {String(selectedProfile.area || '')}, {String(selectedProfile.taluk || '')}, {String(selectedProfile.district || '')}, {String(selectedProfile.state || '')} – {String(selectedProfile.pincode || '')}</p>
                    {Array.isArray(selectedProfile.skills) && selectedProfile.skills.length > 0 && (
                      <p><strong>Skills:</strong> {selectedProfile.skills.join(', ')}</p>
                    )}
                    {selectedProfile.businessAddress ? <p><strong>Address:</strong> {String(selectedProfile.businessAddress)}</p> : null}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <ConfirmDialog
            open={Boolean(confirmState?.open)}
            title={confirmState?.title || ''}
            message={confirmState?.message || ''}
            onCancel={() => setConfirmState(null)}
            onConfirm={async () => {
              if (confirmState) await confirmState.action();
              setConfirmState(null);
            }}
          />
        </main>
      </div>
    </div>
  );
};
