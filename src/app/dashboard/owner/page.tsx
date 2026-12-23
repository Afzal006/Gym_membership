'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  CalendarCheck,
  Zap,
  FileEdit,
  Images,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { OwnerCmsPanel } from '@/components/owner/OwnerCmsPanel';
import { OwnerImagesPanel } from '@/components/owner/OwnerImagesPanel';
import { DEMO_AUTH_STORAGE_KEY, useSiteContent } from '@/lib/siteContentStore';
import { useTrialBookings } from '@/lib/trialBookingStore';
import { LeadStatus } from '@/types';
import {
  ANALYTICS_DATA,
  DEMO_PAYMENTS,
  DEMO_USERS,
  INITIAL_FOLLOW_UPS,
  INITIAL_LEADS,
  STAFF_PERFORMANCE,
} from '@/data/crm';
import { OWNER_AI_PRESETS } from '@/services/mock/aiService';
import { Lead } from '@/types';
import { formatCurrency } from '@/lib/utils';

type OwnerSection =
  | 'overview'
  | 'leads'
  | 'staff'
  | 'cms'
  | 'images'
  | 'plans_offers'
  | 'analytics'
  | 'trials'
  | 'followups'
  | 'revenue'
  | 'ai'
  | 'settings';

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Trial Booked',
  'Trial Done',
  'Joined',
  'Lost',
];

export default function OwnerDashboardPage() {
  const router = useRouter();
  const siteData = useSiteContent();
  const allTrialBookings = useTrialBookings();
  const [section, setSection] = React.useState<OwnerSection>('overview');
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const [leads, setLeads] = React.useState<Lead[]>(() => {
    if (typeof window === 'undefined') return INITIAL_LEADS;
    try {
      const saved = window.localStorage.getItem('fitzone_owner_leads_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Lead[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_LEADS;
  });
  const [leadSearch, setLeadSearch] = React.useState('');
  const [leadStatusFilter, setLeadStatusFilter] = React.useState('All');

  // Owner AI Assistant state (Feature 6)
  const [selectedPresetIdx, setSelectedPresetIdx] = React.useState(0);
  const activePreset = OWNER_AI_PRESETS[selectedPresetIdx];

  const staffUsers = DEMO_USERS.filter((u) => u.role === 'STAFF');

  const persistLeads = (next: Lead[]) => {
    setLeads(next);
    try {
      window.localStorage.setItem('fitzone_owner_leads_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(DEMO_AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
    router.push('/login');
  };

  const handleReassign = (leadId: string, staffId: string) => {
    const staff = staffUsers.find((s) => s.id === staffId);
    if (!staff) return;
    persistLeads(
      leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              assignedStaffId: staff.id,
              assignedStaffName: staff.name,
            }
          : l
      )
    );
  };

  const handleStatusChange = (leadId: string, status: LeadStatus) => {
    persistLeads(leads.map((l) => (l.id === leadId ? { ...l, status } : l)));
  };

  const filteredLeads = leads.filter((l) => {
    const matchSearch =
      l.name.toLowerCase().includes(leadSearch.toLowerCase()) ||
      l.mobile.includes(leadSearch) ||
      l.assignedStaffName.toLowerCase().includes(leadSearch.toLowerCase());
    const matchStatus = leadStatusFilter === 'All' || l.status === leadStatusFilter;
    return matchSearch && matchStatus;
  });

  const totalRevenue = ANALYTICS_DATA.revenueMonthly.reduce((sum, m) => sum + m.total, 0);
  const totalTrialRevenue = ANALYTICS_DATA.revenueMonthly.reduce(
    (sum, m) => sum + m.trialRevenue,
    0
  );
  const totalMembershipRevenue = ANALYTICS_DATA.revenueMonthly.reduce(
    (sum, m) => sum + m.membershipRevenue,
    0
  );

  const NAV: { id: OwnerSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Business Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'leads', label: 'All Enquiries', icon: <Users className="h-4 w-4" /> },
    { id: 'staff', label: 'Staff Overview', icon: <UserCog className="h-4 w-4" /> },
    { id: 'cms', label: 'Website Content', icon: <FileEdit className="h-4 w-4" /> },
    { id: 'images', label: 'Website Images & Gallery', icon: <Images className="h-4 w-4" /> },
    { id: 'plans_offers', label: 'Membership & Offers', icon: <Tag className="h-4 w-4" /> },
    { id: 'analytics', label: 'Reports & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'trials', label: 'Trial Management', icon: <CalendarCheck className="h-4 w-4" /> },
    { id: 'followups', label: 'Follow-Up Messages', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'revenue', label: 'Revenue (Owner Only)', icon: <IndianRupee className="h-4 w-4" /> },
    { id: 'ai', label: 'Owner AI Assistant', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-800 bg-[#0d0d11] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-800 px-5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-zinc-950">
              <Zap className="h-4 w-4 fill-zinc-950" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold leading-none text-white">
                OWNER ADMIN
              </p>
              <p className="text-[10px] text-zinc-400">Admin + Sales Control</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="text-zinc-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                section === item.id
                  ? 'bg-orange-500/15 text-orange-400'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-zinc-800 p-4 text-xs">
          <p className="font-semibold text-white">Aravind Natarajan</p>
          <p className="text-zinc-500">Owner Role • Full Access</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex items-center gap-1.5 text-zinc-400 hover:text-orange-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 overflow-x-hidden">
        <header className="flex h-16 items-center justify-between border-b border-zinc-800 bg-[#0d0d11]/80 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-300 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-2xl font-bold uppercase text-white">
              {NAV.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <span className="rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-xs font-medium text-lime-300">
            6-Month Demo Analytics
          </span>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
          {section === 'overview' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Total Enquiries (Demo)', value: '250', sub: 'Last 6 months' },
                  { label: 'Trials Booked (Live)', value: String(allTrialBookings.length), sub: 'Synced from localStorage' },
                  { label: 'Overdue Follow-ups', value: String(leads.filter((l) => l.isOverdue).length), sub: 'Needs attention' },
                  { label: '6-Month Demo Revenue', value: formatCurrency(totalRevenue), sub: 'Owner-only view' },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                    <p className="text-xs text-zinc-400">{k.label}</p>
                    <p className="mt-1 font-display text-3xl font-extrabold text-white">
                      {k.value}
                    </p>
                    <p className="mt-1 text-[11px] text-orange-400">{k.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <h2 className="mb-4 text-sm font-bold uppercase text-zinc-300">
                    Weekly Enquiries & Joined Members
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={ANALYTICS_DATA.weeklyEnquiries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="week" stroke="#71717a" fontSize={12} />
                        <YAxis stroke="#71717a" fontSize={12} />
                        <Tooltip contentStyle={{ background: '#121216', border: '1px solid #27272a' }} />
                        <Line type="monotone" dataKey="enquiries" stroke="#f97316" strokeWidth={2.5} />
                        <Line type="monotone" dataKey="joined" stroke="#a3e635" strokeWidth={2.5} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <h2 className="mb-4 text-sm font-bold uppercase text-zinc-300">
                    Lead Priority Distribution
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={ANALYTICS_DATA.priorityDistribution}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={4}
                        >
                          {ANALYTICS_DATA.priorityDistribution.map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#121216', border: '1px solid #27272a' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'leads' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search all leads by name, mobile, or staff..."
                  className="w-full max-w-md rounded-lg border border-zinc-700 bg-[#121216] px-4 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <select
                  value={leadStatusFilter}
                  onChange={(e) => setLeadStatusFilter(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-[#121216] px-3 py-2 text-sm text-white"
                >
                  <option value="All">All Statuses</option>
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Lead</th>
                      <th className="px-4 py-3">Goal / Source</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Assigned Staff (Reassign)</th>
                      <th className="px-4 py-3">Next Follow-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {filteredLeads.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{l.name}</p>
                          <p className="font-mono text-xs text-zinc-400">{l.mobile}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          {l.fitnessGoal} • {l.source}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-orange-400">
                          {l.priority}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={l.status}
                            onChange={(e) =>
                              handleStatusChange(l.id, e.target.value as LeadStatus)
                            }
                            className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-white"
                          >
                            {LEAD_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={l.assignedStaffId}
                            onChange={(e) => handleReassign(l.id, e.target.value)}
                            className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-white"
                          >
                            {staffUsers.map((s) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-400">{l.nextFollowUpDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'staff' && (
            <div className="grid gap-6 md:grid-cols-2">
              {STAFF_PERFORMANCE.map((s) => (
                <div key={s.staffId} className="rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white">{s.staffName}</h2>
                      <p className="text-xs text-zinc-400">{s.title} • {s.email}</p>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                      Active
                    </span>
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl bg-zinc-950 p-3">
                      <p className="text-xl font-bold text-white">{s.assignedLeads}</p>
                      <p className="text-[11px] text-zinc-500">Assigned</p>
                    </div>
                    <div className="rounded-xl bg-zinc-950 p-3">
                      <p className="text-xl font-bold text-orange-400">{s.membersJoined}</p>
                      <p className="text-[11px] text-zinc-500">Joined</p>
                    </div>
                    <div className="rounded-xl bg-zinc-950 p-3">
                      <p className="text-xl font-bold text-lime-400">{s.conversionRate}%</p>
                      <p className="text-[11px] text-zinc-500">Conversion</p>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-zinc-400">
                    Trials booked: {s.trialsBooked} • Overdue follow-ups:{' '}
                    <span className={s.overdueFollowUps > 0 ? 'text-red-400 font-semibold' : 'text-emerald-400'}>
                      {s.overdueFollowUps}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {section === 'analytics' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                <h2 className="mb-4 text-sm font-bold uppercase text-zinc-300">
                  Enquiries & Conversions by Source
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ANALYTICS_DATA.enquiriesBySource}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="source" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={12} />
                      <Tooltip contentStyle={{ background: '#121216', border: '1px solid #27272a' }} />
                      <Bar dataKey="enquiries" fill="#f97316" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="joined" fill="#a3e635" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                <h2 className="mb-4 text-sm font-bold uppercase text-zinc-300">
                  Sales Pipeline Stages
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ANALYTICS_DATA.pipeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="stage" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={12} />
                      <Tooltip contentStyle={{ background: '#121216', border: '1px solid #27272a' }} />
                      <Bar dataKey="count" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5 lg:col-span-2">
                <h2 className="mb-3 text-sm font-bold uppercase text-zinc-300">
                  Top Lost Lead Reasons (Trial Show-up Rate: {ANALYTICS_DATA.trialShowUpRate}%)
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {ANALYTICS_DATA.lostReasons.map((r) => (
                    <div key={r.reason} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                      <p className="font-display text-2xl font-bold text-red-400">
                        {r.count}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">{r.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'trials' && (
            <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Visitor</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Assigned Staff</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-4 py-3">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {allTrialBookings.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-mono text-xs text-orange-400">{t.bookingCode}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{t.visitorName}</p>
                        <p className="text-xs text-zinc-400">{t.mobile}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">{t.date} • {t.slotLabel}</td>
                      <td className="px-4 py-3 text-xs text-zinc-300">{t.assignedStaffName}</td>
                      <td className="px-4 py-3 text-xs text-amber-300">{t.paymentStatus}</td>
                      <td className="px-4 py-3 text-xs text-zinc-200">{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'followups' && (
            <div className="space-y-3">
              {INITIAL_FOLLOW_UPS.map((m) => (
                <div key={m.id} className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-white">
                      {m.leadName} <span className="text-xs font-normal text-zinc-400">({m.language})</span>
                    </p>
                    <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-semibold text-orange-300">
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-zinc-300">{m.content}</p>
                  <p className="mt-2 text-xs text-zinc-500">Assigned Staff: {m.assignedStaffName}</p>
                </div>
              ))}
            </div>
          )}

          {section === 'revenue' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <p className="text-xs text-zinc-400">Total 6-Month Revenue (Demo)</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-orange-400">
                    {formatCurrency(totalRevenue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <p className="text-xs text-zinc-400">Membership Revenue (Demo)</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-white">
                    {formatCurrency(totalMembershipRevenue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <p className="text-xs text-zinc-400">Trial Pass Payments (Demo)</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-lime-400">
                    {formatCurrency(totalTrialRevenue)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                <h2 className="mb-4 text-sm font-bold uppercase text-zinc-300">
                  Monthly Revenue Trend (Owner Only — Demo Data)
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ANALYTICS_DATA.revenueMonthly}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="month" stroke="#71717a" fontSize={12} />
                      <YAxis stroke="#71717a" fontSize={12} />
                      <Tooltip contentStyle={{ background: '#121216', border: '1px solid #27272a' }} />
                      <Bar dataKey="membershipRevenue" fill="#f97316" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Payer</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Total (incl. GST)</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {DEMO_PAYMENTS.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono text-xs text-orange-400">{p.referenceCode}</td>
                        <td className="px-4 py-3 text-white">{p.payerName}</td>
                        <td className="px-4 py-3 text-xs text-zinc-300">{p.type}</td>
                        <td className="px-4 py-3 font-semibold text-white">{formatCurrency(p.totalAmount)}</td>
                        <td className="px-4 py-3 text-xs text-zinc-400">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'cms' && <OwnerCmsPanel mode="cms" />}

          {section === 'images' && <OwnerImagesPanel />}

          {section === 'plans_offers' && <OwnerCmsPanel mode="plans_offers" />}

          {section === 'settings' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <h2 className="text-base font-bold text-white">Gym Information</h2>
                <div className="space-y-2 text-sm text-zinc-300">
                  <p><span className="text-zinc-500">Brand:</span> {siteData.content.brandName}</p>
                  <p><span className="text-zinc-500">Address:</span> {siteData.content.address}</p>
                  <p><span className="text-zinc-500">Phone:</span> {siteData.content.phone}</p>
                  <p><span className="text-zinc-500">Email:</span> {siteData.content.email}</p>
                  <p><span className="text-zinc-500">Mon–Fri:</span> {siteData.hours.weekdays}</p>
                  <p><span className="text-zinc-500">Saturday:</span> {siteData.hours.saturday}</p>
                  <p><span className="text-zinc-500">Sunday:</span> {siteData.hours.sunday}</p>
                </div>
                <Link
                  href="/"
                  className="mt-3 inline-block rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400"
                >
                  Open Live Public Website →
                </Link>
              </div>
              <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <h2 className="text-base font-bold text-white">Demo Accounts</h2>
                <div className="space-y-2 text-xs text-zinc-300">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                    <p className="font-semibold text-orange-400">Gym Owner / Admin</p>
                    <p className="font-mono">owner@fitzone.demo / Owner@123</p>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                    <p className="font-semibold text-sky-400">Front-desk Staff</p>
                    <p className="font-mono">staff@fitzone.demo / Staff@123</p>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Frontend demo only — changes persist locally in your browser via localStorage.
                </p>
              </div>
            </div>
          )}

          {section === 'ai' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-orange-400" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      AI Feature 6 — Owner AI Business Assistant (Mock)
                    </p>
                    <p className="text-xs text-zinc-300">
                      Ask business performance questions using 6-month demonstration analytics.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Read-Only Data Access
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {OWNER_AI_PRESETS.map((p, idx) => (
                  <button
                    key={p.question}
                    type="button"
                    onClick={() => setSelectedPresetIdx(idx)}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                      idx === selectedPresetIdx
                        ? 'bg-orange-500 text-zinc-950'
                        : 'border border-zinc-700 bg-[#121216] text-zinc-300 hover:border-orange-500'
                    }`}
                  >
                    {p.question}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6">
                <p className="text-xs uppercase tracking-wider text-orange-400">
                  {activePreset.metricLabel}
                </p>
                <p className="mt-1 font-display text-4xl font-extrabold text-white">
                  {activePreset.metricValue}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">{activePreset.answer}</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
