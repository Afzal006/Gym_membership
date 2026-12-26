'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  FileEdit,
  Images,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Receipt,
  RefreshCw,
  Search,
  UserCog,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { OwnerCmsPanel } from '@/components/owner/OwnerCmsPanel';
import { OwnerImagesPanel } from '@/components/owner/OwnerImagesPanel';
import { OwnerRefundsPanel } from '@/components/owner/OwnerRefundsPanel';
import { OwnerReportsPanel } from '@/components/owner/OwnerReportsPanel';
import { OwnerTrialsPanel } from '@/components/owner/OwnerTrialsPanel';
import { AuthProfile, signOutFromFitzone } from '@/lib/authSession';
import {
  ApiError,
  ApiLeadStatus,
  crmApi,
  LeadSummary,
  OwnerReportSummary,
  StaffMember,
} from '@/lib/crmApi';

type OwnerSection =
  | 'overview'
  | 'leads'
  | 'staff'
  | 'trials'
  | 'refunds'
  | 'reports'
  | 'cms'
  | 'images';

const LEAD_STATUSES: ApiLeadStatus[] = [
  'NEW',
  'CONTACTED',
  'TRIAL_BOOKED',
  'TRIAL_DONE',
  'JOINED',
  'LOST',
];

function OwnerDashboardContent({ profile }: { profile: AuthProfile }) {
  const router = useRouter();
  const [section, setSection] = React.useState<OwnerSection>('overview');
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const [leads, setLeads] = React.useState<LeadSummary[]>([]);
  const [staff, setStaff] = React.useState<StaffMember[]>([]);
  const [report, setReport] = React.useState<OwnerReportSummary | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');

  const [inviteForm, setInviteForm] = React.useState({
    full_name: '',
    email: '',
    phone: '',
    employee_id: '',
    designation: 'Front-desk Executive',
    joining_date: new Date().toISOString().slice(0, 10),
  });

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleSessionError = React.useCallback(
    async (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        await signOutFromFitzone();
        router.replace('/login');
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load owner data from the API.');
    },
    [router]
  );

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [leadsRes, staffRes, reportRes] = await Promise.all([
        crmApi.listLeads(),
        crmApi.listStaff(),
        crmApi.getOwnerReportSummary(),
      ]);
      setLeads(leadsRes);
      setStaff(staffRes);
      setReport(reportRes);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setLoading(false);
    }
  }, [handleSessionError]);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [leadsRes, staffRes, reportRes] = await Promise.all([
          crmApi.listLeads(),
          crmApi.listStaff(),
          crmApi.getOwnerReportSummary(),
        ]);
        if (!active) return;
        setLeads(leadsRes);
        setStaff(staffRes);
        setReport(reportRes);
      } catch (err) {
        if (!active) return;
        await handleSessionError(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [handleSessionError]);

  const handleLogout = async () => {
    await signOutFromFitzone();
    router.push('/login');
  };

  const handleAssignLead = async (leadId: string, staffProfileId: string) => {
    if (!staffProfileId) return;
    setSaving(true);
    setError('');
    try {
      await crmApi.assignLead(leadId, staffProfileId);
      await loadAll();
      showNotice('Lead assignment updated.');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStaff = async (member: StaffMember) => {
    setSaving(true);
    setError('');
    try {
      const res = member.is_active
        ? await crmApi.deactivateStaff(member.staff_profile_id)
        : await crmApi.activateStaff(member.staff_profile_id);
      await loadAll();
      showNotice(res.message);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = await crmApi.inviteStaff({
        ...inviteForm,
        phone: inviteForm.phone || undefined,
      });
      setInviteForm({
        full_name: '',
        email: '',
        phone: '',
        employee_id: '',
        designation: 'Front-desk Executive',
        joining_date: new Date().toISOString().slice(0, 10),
      });
      await loadAll();
      showNotice(`Invitation sent to ${created.email}.`);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const activeStaff = staff.filter((s) => s.is_active);
  const filteredLeads = leads.filter((lead) => {
    const q = search.toLowerCase();
    const matchSearch =
      lead.customer.full_name.toLowerCase().includes(q) ||
      lead.customer.phone.includes(q) ||
      lead.message.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || lead.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const navItems: { key: OwnerSection; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview & Pipeline', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'leads', label: 'All Enquiries', icon: <Users className="h-4 w-4" /> },
    { key: 'staff', label: 'Staff Management', icon: <UserCog className="h-4 w-4" /> },
    { key: 'trials', label: 'Trials & Slots', icon: <Calendar className="h-4 w-4" /> },
    { key: 'refunds', label: 'Refunds', icon: <Receipt className="h-4 w-4" /> },
    { key: 'reports', label: 'Analytics & Reports', icon: <BarChart3 className="h-4 w-4" /> },
    { key: 'cms', label: 'Website Content', icon: <FileEdit className="h-4 w-4" /> },
    { key: 'images', label: 'Images & Gallery', icon: <Images className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen bg-[#0B0B0D] text-zinc-100">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-800 bg-[#121216] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-zinc-950">
              <Zap className="h-4 w-4 fill-zinc-950" />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold uppercase text-white">FITZONE</p>
              <p className="text-[10px] uppercase tracking-wider text-orange-400">
                Gym Owner / Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="text-zinc-400 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 text-sm">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSection(item.key);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 font-medium transition ${
                section === item.key
                  ? 'bg-orange-500/15 text-orange-400'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
          <p className="px-3 pt-4 text-[11px] text-zinc-500">
            Signed in as <strong className="text-zinc-300">{profile.full_name}</strong>
          </p>
          <p className="px-3 text-[11px] text-zinc-500">Role: {profile.role}</p>
        </nav>

        <div className="border-t border-zinc-800 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-zinc-800 bg-[#121216] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="text-zinc-400 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg font-extrabold uppercase text-white">
              Owner Console
            </h1>
          </div>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-orange-500/60 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        <main className="flex-1 space-y-6 p-5 sm:p-6">
          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-[#121216] p-12 text-sm text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" />
              Loading live owner metrics...
            </div>
          ) : section === 'overview' ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                  <p className="text-xs text-zinc-400">Total Enquiries</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-white">
                    {report?.total_enquiries ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                  <p className="text-xs text-zinc-400">Unique Customers</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-orange-400">
                    {report?.total_customers ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                  <p className="text-xs text-zinc-400">Unassigned Leads</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-amber-400">
                    {report?.unassigned_enquiries ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                  <p className="text-xs text-zinc-400">Active Staff</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-emerald-400">
                    {report?.active_staff_count ?? 0}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <BarChart3 className="h-5 w-5 text-orange-400" /> Lead Pipeline Summary
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {LEAD_STATUSES.map((st) => (
                    <div
                      key={st}
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-center"
                    >
                      <p className="text-[11px] font-medium text-zinc-400">{st}</p>
                      <p className="mt-1 font-display text-2xl font-bold text-white">
                        {report?.by_status?.[st] ?? 0}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : section === 'leads' ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search all enquiries..."
                    className="w-full rounded-lg border border-zinc-800 bg-[#121216] py-2 pr-3 pl-9 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-zinc-800 bg-[#121216] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {filteredLeads.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
                  No enquiries found.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#121216]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-800 bg-zinc-950 text-xs uppercase text-zinc-400">
                      <tr>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Message</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Assigned Staff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {filteredLeads.map((lead) => (
                        <tr key={lead.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{lead.customer.full_name}</p>
                            <p className="text-xs text-zinc-400">{lead.customer.phone}</p>
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-xs text-zinc-300">
                            {lead.message}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full border border-orange-500/30 bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-300">
                              {lead.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={saving || activeStaff.length === 0}
                              value={lead.assigned_staff_id || ''}
                              onChange={(e) => handleAssignLead(lead.id, e.target.value)}
                              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">Unassigned</option>
                              {activeStaff.map((s) => (
                                <option key={s.staff_profile_id} value={s.staff_profile_id}>
                                  {s.full_name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : section === 'staff' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-white">
                  Front-desk Staff ({staff.length})
                </h2>
                {staff.length === 0 ? (
                  <div className="rounded-xl border border-zinc-800 bg-[#121216] p-8 text-center text-sm text-zinc-400">
                    No staff accounts yet. Invite a Front-desk Staff member on the right.
                  </div>
                ) : (
                  staff.map((member) => (
                    <div
                      key={member.staff_profile_id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121216] p-4"
                    >
                      <div>
                        <p className="font-semibold text-white">{member.full_name}</p>
                        <p className="text-xs text-zinc-400">
                          {member.email} • {member.employee_id} • {member.designation}
                        </p>
                        <p className="mt-1 text-xs text-orange-300">
                          Assigned leads: {member.assigned_enquiries_count}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleStaff(member)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          member.is_active
                            ? 'border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
                            : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        } disabled:opacity-50`}
                      >
                        {member.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-5">
                <form
                  onSubmit={handleInviteStaff}
                  className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5"
                >
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <UserPlus className="h-5 w-5 text-orange-400" /> Invite Staff Member
                  </h2>
                  <input
                    required
                    value={inviteForm.full_name}
                    onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                  <input
                    required
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                  <input
                    value={inviteForm.phone}
                    onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                    placeholder="Phone (optional)"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      value={inviteForm.employee_id}
                      onChange={(e) =>
                        setInviteForm({ ...inviteForm, employee_id: e.target.value })
                      }
                      placeholder="Employee ID"
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                    <input
                      required
                      type="date"
                      value={inviteForm.joining_date}
                      onChange={(e) =>
                        setInviteForm({ ...inviteForm, joining_date: e.target.value })
                      }
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <input
                    required
                    value={inviteForm.designation}
                    onChange={(e) =>
                      setInviteForm({ ...inviteForm, designation: e.target.value })
                    }
                    placeholder="Designation"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                  >
                    Send Supabase Staff Invite
                  </button>
                </form>
              </div>
            </div>
          ) : section === 'trials' ? (
            <OwnerTrialsPanel />
          ) : section === 'refunds' ? (
            <OwnerRefundsPanel />
          ) : section === 'reports' ? (
            <OwnerReportsPanel />
          ) : section === 'cms' ? (
            <OwnerCmsPanel mode="cms" onSaved={showNotice} />
          ) : (
            <OwnerImagesPanel />
          )}
        </main>
      </div>
    </div>
  );
}

export default function OwnerDashboardPage() {
  return (
    <AuthGuard requiredRole="OWNER">
      {(profile) => <OwnerDashboardContent profile={profile} />}
    </AuthGuard>
  );
}
