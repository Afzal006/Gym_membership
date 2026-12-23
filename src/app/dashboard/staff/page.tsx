'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Zap,
  Flame,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Sparkles,
  Users,
  Ban,
  Menu,
  X,
} from 'lucide-react';
import { DEMO_AUTH_STORAGE_KEY } from '@/lib/siteContentStore';
import { useTrialBookings } from '@/lib/trialBookingStore';
import {
  INITIAL_FOLLOW_UPS,
  INITIAL_LEADS,
} from '@/data/crm';
import { FollowUpMessage, Lead, LeadStatus } from '@/types';
import { formatDate } from '@/lib/utils';
import { extractMockEnquiryInfo } from '@/services/mock/aiService';

const CURRENT_STAFF_ID = 'staff-1';
const CURRENT_STAFF_NAME = 'Kavya Subramanian';

type StaffSection = 'overview' | 'leads' | 'followups' | 'trials' | 'outbox';

const LIFECYCLE_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Trial Booked',
  'Trial Done',
  'Joined',
  'Lost',
];

export default function StaffDashboardPage() {
  const router = useRouter();
  const [section, setSection] = React.useState<StaffSection>('overview');
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [notice, setNotice] = React.useState('');

  // Scoped strictly to staff-1 (Front-Desk Staff sees ONLY their assigned leads)
  const [leads, setLeads] = React.useState<Lead[]>(() => {
    const defaults = INITIAL_LEADS.filter((l) => l.assignedStaffId === CURRENT_STAFF_ID);
    if (typeof window === 'undefined') return defaults;
    try {
      const saved = window.localStorage.getItem('fitzone_staff_leads_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Lead[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((l) => l.assignedStaffId === CURRENT_STAFF_ID);
        }
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('All');
  const [priorityFilter, setPriorityFilter] = React.useState<string>('All');
  const [noteInput, setNoteInput] = React.useState('');
  const [lostReason, setLostReason] = React.useState('');
  const [nextFollowUp, setNextFollowUp] = React.useState('2026-12-26');
  const [followUpNote, setFollowUpNote] = React.useState('');
  const [followUpDates, setFollowUpDates] = React.useState<Record<string, string>>({});

  const persistLeads = (next: Lead[]) => {
    setLeads(next);
    try {
      window.localStorage.setItem('fitzone_staff_leads_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(DEMO_AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
    router.push('/login');
  };

  const [outbox, setOutbox] = React.useState<FollowUpMessage[]>(
    INITIAL_FOLLOW_UPS.filter((m) => m.assignedStaffId === CURRENT_STAFF_ID)
  );
  const [editingMsgId, setEditingMsgId] = React.useState<string | null>(null);
  const [editingText, setEditingText] = React.useState('');

  const allTrials = useTrialBookings();
  const myTrials = allTrials.filter(
    (t) => t.assignedStaffId === CURRENT_STAFF_ID
  );

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || null;
  const overdueLeads = leads.filter((l) => l.isOverdue);
  const hotLeads = leads.filter((l) => l.priority === 'Hot');
  const newLeads = leads.filter((l) => l.status === 'New');

  const filteredLeads = leads.filter((lead) => {
    const matchSearch =
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      lead.mobile.includes(search) ||
      lead.fitnessGoal.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'All' || lead.status === statusFilter;
    const matchPriority = priorityFilter === 'All' || lead.priority === priorityFilter;
    return matchSearch && matchStatus && matchPriority;
  });

  const handleAddNote = () => {
    if (!selectedLead || !noteInput.trim()) return;
    const updated = leads.map((l) =>
      l.id === selectedLead.id
        ? {
            ...l,
            history: [
              {
                id: `h-${Date.now()}`,
                leadId: l.id,
                type: 'note' as const,
                title: 'Staff Note Added',
                description: noteInput.trim(),
                createdBy: CURRENT_STAFF_NAME,
                createdAt: new Date().toISOString(),
              },
              ...l.history,
            ],
          }
        : l
    );
    persistLeads(updated);
    setNoteInput('');
    showNotice(`Note saved for ${selectedLead.name}.`);
  };

  const handleStatusChange = (newStatus: LeadStatus) => {
    if (!selectedLead) return;
    if (newStatus === 'Lost' && !lostReason.trim()) {
      showNotice('Please enter a Lost reason before marking a lead as Lost.');
      return;
    }
    const updated = leads.map((l) =>
      l.id === selectedLead.id
        ? {
            ...l,
            status: newStatus,
            lostReason: newStatus === 'Lost' ? lostReason.trim() : undefined,
            history: [
              {
                id: `h-${Date.now()}`,
                leadId: l.id,
                type: 'status_change' as const,
                title: `Status changed to ${newStatus}`,
                description:
                  newStatus === 'Lost'
                    ? `Reason: ${lostReason.trim()}`
                    : `Updated by ${CURRENT_STAFF_NAME}`,
                createdBy: CURRENT_STAFF_NAME,
                createdAt: new Date().toISOString(),
              },
              ...l.history,
            ],
          }
        : l
    );
    persistLeads(updated);
    if (newStatus === 'Lost') setLostReason('');
    showNotice(`Status updated to ${newStatus} for ${selectedLead.name}.`);
  };

  const handleScheduleFollowUp = () => {
    if (!selectedLead) return;
    const updated = leads.map((l) =>
      l.id === selectedLead.id
        ? {
            ...l,
            nextFollowUpDate: nextFollowUp,
            isOverdue: false,
            history: [
              {
                id: `h-${Date.now()}`,
                leadId: l.id,
                type: 'follow_up' as const,
                title: 'Follow-up Scheduled',
                description: `Next follow-up set for ${nextFollowUp}.`,
                createdBy: CURRENT_STAFF_NAME,
                createdAt: new Date().toISOString(),
              },
              ...l.history,
            ],
          }
        : l
    );
    persistLeads(updated);
    showNotice(`Follow-up date updated to ${nextFollowUp}.`);
  };

  const handleQuickFollowUpUpdate = (leadId: string, newDate: string, note: string) => {
    const target = leads.find((l) => l.id === leadId);
    if (!target) return;
    const updated = leads.map((l) =>
      l.id === leadId
        ? {
            ...l,
            nextFollowUpDate: newDate || l.nextFollowUpDate,
            isOverdue: false,
            history: [
              {
                id: `h-${Date.now()}`,
                leadId: l.id,
                type: 'follow_up' as const,
                title: 'Follow-up Updated',
                description: `${note.trim() ? `${note.trim()} — ` : ''}Next follow-up: ${newDate || l.nextFollowUpDate}`,
                createdBy: CURRENT_STAFF_NAME,
                createdAt: new Date().toISOString(),
              },
              ...l.history,
            ],
          }
        : l
    );
    persistLeads(updated);
    setFollowUpNote('');
    showNotice(`Follow-up updated for ${target.name}.`);
  };

  const handleApproveOutbox = (id: string, action: 'Approved' | 'Rejected') => {
    setOutbox((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              status: action,
              approvalHistory: [
                ...m.approvalHistory,
                {
                  action: `${action} (Not Sent — Phase 1)`,
                  by: CURRENT_STAFF_NAME,
                  at: new Date().toISOString(),
                },
              ],
            }
          : m
      )
    );
  };

  const NAV: { id: StaffSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'leads', label: 'My Enquiries', icon: <Users className="h-4 w-4" /> },
    { id: 'followups', label: 'Follow-ups', icon: <CalendarClock className="h-4 w-4" /> },
    { id: 'trials', label: 'Trial Bookings', icon: <CalendarCheck className="h-4 w-4" /> },
    { id: 'outbox', label: 'Follow-Up Outbox', icon: <MessageSquare className="h-4 w-4" /> },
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
                STAFF PORTAL
              </p>
              <p className="text-[10px] text-zinc-400">Front-Desk Role</p>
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

        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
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
          <p className="font-semibold text-white">{CURRENT_STAFF_NAME}</p>
          <p className="text-zinc-500">Assigned Leads Only</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex items-center gap-1.5 text-zinc-400 hover:text-orange-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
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
          <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-300">
            Phase 1 Demo Data
          </span>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
          {notice && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
              {notice}
            </div>
          )}
          {section === 'overview' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Assigned Leads', value: leads.length, color: 'text-white' },
                  { label: 'New Enquiries', value: newLeads.length, color: 'text-sky-400' },
                  { label: 'Hot Leads', value: hotLeads.length, color: 'text-orange-400' },
                  { label: 'Upcoming Trials', value: myTrials.filter((t) => t.status !== 'Cancelled').length, color: 'text-lime-400' },
                  { label: 'Overdue Follow-ups', value: overdueLeads.length, color: 'text-red-400' },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                    <p className="text-xs text-zinc-400">{kpi.label}</p>
                    <p className={`mt-1 font-display text-3xl font-extrabold ${kpi.color}`}>
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Overdue follow-ups shown first */}
              <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-red-400">
                  <AlertCircle className="h-4 w-4" /> Overdue Follow-Ups (Priority First)
                </h2>
                {overdueLeads.length === 0 ? (
                  <p className="mt-3 text-sm text-zinc-400">All caught up! No overdue follow-ups.</p>
                ) : (
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {overdueLeads.map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#121216] p-4"
                      >
                        <div>
                          <p className="font-semibold text-white">{l.name}</p>
                          <p className="text-xs text-zinc-400">
                            {l.mobile} • {l.fitnessGoal} • Due {l.nextFollowUpDate}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLeadId(l.id);
                            setSection('leads');
                          }}
                          className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-orange-400"
                        >
                          Open Lead
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Today's tasks */}
              <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Today&apos;s Tasks
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-orange-400" />
                    Call overdue leads ({overdueLeads.length}) and confirm preferred batch.
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-lime-400" />
                    Review {outbox.filter((m) => m.status === 'Pending Approval').length} pending follow-up draft(s) in the Outbox.
                  </li>
                </ul>
              </div>
            </>
          )}

          {section === 'leads' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, mobile, or goal..."
                    className="w-full rounded-lg border border-zinc-700 bg-[#121216] py-2 pr-3 pl-9 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-[#121216] px-3 py-2 text-sm text-white"
                >
                  <option value="All">All Statuses</option>
                  {LIFECYCLE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-[#121216] px-3 py-2 text-sm text-white"
                >
                  <option value="All">All Priorities</option>
                  <option value="Hot">Hot</option>
                  <option value="Warm">Warm</option>
                  <option value="Cold">Cold</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Lead</th>
                      <th className="px-4 py-3">Goal / Interest</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Next Follow-Up</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {filteredLeads.map((l) => (
                      <tr key={l.id} className="hover:bg-zinc-900/40">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{l.name}</p>
                          <p className="font-mono text-xs text-zinc-400">{l.mobile}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          {l.fitnessGoal} • {l.interest}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-400">{l.source}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              l.priority === 'Hot'
                                ? 'bg-orange-500/15 text-orange-400'
                                : l.priority === 'Warm'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            <Flame className="h-3 w-3" /> {l.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-zinc-200">{l.status}</td>
                        <td className="px-4 py-3 text-xs">
                          <span className={l.isOverdue ? 'font-semibold text-red-400' : 'text-zinc-400'}>
                            {l.nextFollowUpDate} {l.isOverdue ? '(Overdue)' : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(l.id)}
                            className="rounded-lg border border-zinc-700 px-3 py-1 text-xs font-medium text-white hover:border-orange-500"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Lead Detail Drawer/Panel */}
              {selectedLead && (
                <div className="grid gap-6 rounded-2xl border border-orange-500/30 bg-[#121216] p-6 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-white">{selectedLead.name}</h2>
                        <p className="font-mono text-xs text-zinc-400">{selectedLead.mobile}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedLeadId(null)}
                        className="text-xs text-zinc-400 hover:text-white"
                      >
                        Close ✕
                      </button>
                    </div>

                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
                      <p className="font-semibold text-orange-400">
                        AI Feature 4 — Priority Classification ({selectedLead.priority})
                      </p>
                      <ul className="mt-2 space-y-1 text-zinc-300">
                        {selectedLead.priorityReasons.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </div>

                    {/* AI Feature 3: Extracted Info */}
                    {(() => {
                      const ext =
                        selectedLead.extractedInfo || extractMockEnquiryInfo(selectedLead.latestMessage);
                      return (
                        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
                          <p className="flex items-center gap-1.5 font-semibold text-lime-400">
                            <Sparkles className="h-3.5 w-3.5" /> AI Feature 3 — Extracted Enquiry Info (Demo)
                          </p>
                          <p className="mt-2 italic text-zinc-400">&ldquo;{selectedLead.latestMessage}&rdquo;</p>
                          <div className="mt-3 grid grid-cols-2 gap-2 text-zinc-300">
                            <div><span className="text-zinc-500">Goal:</span> {ext.fitnessGoal || '—'}</div>
                            <div><span className="text-zinc-500">Interest:</span> {ext.interest || '—'}</div>
                            <div><span className="text-zinc-500">Time:</span> {ext.preferredTime || '—'}</div>
                            <div><span className="text-zinc-500">Budget:</span> {ext.budget || '—'}</div>
                          </div>
                          {ext.additionalNotes && (
                            <p className="mt-2 text-amber-300">Note: {ext.additionalNotes}</p>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                        Update Status (New → Contacted → Trial Booked → Trial Done → Joined / Lost)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {LIFECYCLE_STATUSES.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusChange(st)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                              selectedLead.status === st
                                ? 'bg-orange-500 text-zinc-950'
                                : 'border border-zinc-700 text-zinc-300 hover:border-orange-500'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={lostReason}
                        onChange={(e) => setLostReason(e.target.value)}
                        placeholder="Required reason if marking as Lost..."
                        className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                      />
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={nextFollowUp}
                        onChange={(e) => setNextFollowUp(e.target.value)}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={handleScheduleFollowUp}
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-white hover:border-orange-500"
                      >
                        Schedule Follow-Up
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add a call or visit note..."
                        className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddNote}
                        className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-zinc-950"
                      >
                        Add Note
                      </button>
                    </div>

                    <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                      <p className="text-[11px] font-semibold uppercase text-zinc-500">Activity History</p>
                      {selectedLead.history.map((h) => (
                        <div key={h.id} className="border-l-2 border-orange-500/40 pl-3 text-xs">
                          <p className="font-semibold text-white">{h.title}</p>
                          <p className="text-zinc-400">{h.description}</p>
                          <p className="text-[10px] text-zinc-500">
                            {h.createdBy} • {formatDate(h.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {section === 'followups' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs text-zinc-400">
                Upcoming and overdue follow-ups for your assigned enquiries only. Update dates or log a follow-up note below.
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {leads.map((lead) => (
                  <div
                    key={lead.id}
                    className={`space-y-3 rounded-2xl border p-5 ${
                      lead.isOverdue
                        ? 'border-red-500/40 bg-red-500/5'
                        : 'border-zinc-800 bg-[#121216]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">{lead.name}</p>
                        <p className="font-mono text-xs text-zinc-400">{lead.mobile} • {lead.fitnessGoal}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          lead.isOverdue
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-orange-500/15 text-orange-300'
                        }`}
                      >
                        {lead.isOverdue ? 'Overdue' : 'Upcoming'} • {lead.nextFollowUpDate}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">Status: <strong>{lead.status}</strong> • Interest: {lead.interest}</p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="date"
                        value={followUpDates[lead.id] ?? lead.nextFollowUpDate}
                        onChange={(e) =>
                          setFollowUpDates((prev) => ({ ...prev, [lead.id]: e.target.value }))
                        }
                        className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        placeholder="Add follow-up note..."
                        onChange={(e) => setFollowUpNote(e.target.value)}
                        className="flex-1 min-w-[160px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickFollowUpUpdate(
                            lead.id,
                            followUpDates[lead.id] ?? lead.nextFollowUpDate,
                            followUpNote
                          )
                        }
                        className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-orange-400"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'trials' && (
            <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Booking Code</th>
                    <th className="px-4 py-3">Visitor</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {myTrials.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-mono text-xs text-orange-400">{t.bookingCode}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{t.visitorName}</p>
                        <p className="text-xs text-zinc-400">{t.mobile}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">
                        {t.date} • {t.slotLabel}
                      </td>
                      <td className="px-4 py-3 text-xs text-amber-300">{t.paymentStatus}</td>
                      <td className="px-4 py-3 text-xs text-zinc-200">{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'outbox' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs text-zinc-400">
                AI Feature 5 — Follow-Up Message Drafts (English & Tamil). Active offers only.
                <strong> No SMS, WhatsApp, or email is actually sent in Phase 1.</strong>
              </div>
              {outbox.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-2xl border border-zinc-800 bg-[#121216] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-white">
                        {msg.leadName}{' '}
                        <span className="font-mono text-xs font-normal text-zinc-400">
                          ({msg.leadMobile})
                        </span>
                      </p>
                      <p className="text-xs text-zinc-400">
                        {msg.purpose} • Language: <span className="text-orange-300">{msg.language}</span>
                        {msg.activeOfferUsed && ` • Offer: ${msg.activeOfferUsed}`}
                      </p>
                    </div>
                    <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-200">
                      {msg.status}
                    </span>
                  </div>

                  {msg.doNotContact ? (
                    <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                      <Ban className="h-4 w-4" /> Blocked: Customer has Do-Not-Contact enabled.
                    </div>
                  ) : editingMsgId === msg.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm text-white"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOutbox((prev) =>
                              prev.map((m) => (m.id === msg.id ? { ...m, content: editingText } : m))
                            );
                            setEditingMsgId(null);
                          }}
                          className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-zinc-950"
                        >
                          Save Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm leading-relaxed text-zinc-200">
                      {msg.content}
                    </p>
                  )}

                  {!msg.doNotContact && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(msg.id);
                          setEditingText(msg.content);
                        }}
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-white hover:border-orange-500"
                      >
                        Edit Draft
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveOutbox(msg.id, 'Approved')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Approve (Do Not Send)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveOutbox(msg.id, 'Rejected')}
                        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
