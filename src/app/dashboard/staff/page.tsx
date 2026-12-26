'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AuthProfile, signOutFromFitzone } from '@/lib/authSession';
import {
  ApiError,
  ApiLeadStatus,
  crmApi,
  LeadAiAnalysis,
  LeadDetail,
  LeadFollowUpDraft,
  LeadSummary,
} from '@/lib/crmApi';

const LEAD_STATUSES: ApiLeadStatus[] = [
  'NEW',
  'CONTACTED',
  'TRIAL_BOOKED',
  'TRIAL_DONE',
  'JOINED',
  'LOST',
];

function StaffDashboardContent({ profile }: { profile: AuthProfile }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [leads, setLeads] = React.useState<LeadSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');

  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<LeadDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  const [noteInput, setNoteInput] = React.useState('');
  const [statusReason, setStatusReason] = React.useState('');
  const [followUpDate, setFollowUpDate] = React.useState('');
  const [followUpDraft, setFollowUpDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // AI Analysis & Follow-up Drafts state
  const [analysis, setAnalysis] = React.useState<LeadAiAnalysis | null>(null);
  const [drafts, setDrafts] = React.useState<LeadFollowUpDraft[]>([]);
  const [draftLang, setDraftLang] = React.useState<'English' | 'Tamil' | 'Tanglish'>('English');
  const [aiBusy, setAiBusy] = React.useState(false);
  const [editingDraftId, setEditingDraftId] = React.useState<string | null>(null);
  const [editingDraftText, setEditingDraftText] = React.useState('');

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
      setError(err instanceof Error ? err.message : 'Unable to load data from the API.');
    },
    [router]
  );

  const loadLeads = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await crmApi.listLeads();
      setLeads(data);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setLoading(false);
    }
  }, [handleSessionError]);

  const loadLeadDetail = React.useCallback(
    async (id: string) => {
      setSelectedLeadId(id);
      setDetailLoading(true);
      setError('');
      setEditingDraftId(null);
      try {
        const [data, aiRes, draftRows] = await Promise.all([
          crmApi.getLeadDetail(id),
          crmApi.getLeadAiAnalysis(id).catch(() => ({ enquiry_id: id, analysis: null })),
          crmApi.listLeadDrafts(id).catch(() => [] as LeadFollowUpDraft[]),
        ]);
        setDetail(data);
        setAnalysis(aiRes.analysis);
        setDrafts(draftRows);
      } catch (err) {
        setDetail(null);
        setAnalysis(null);
        setDrafts([]);
        await handleSessionError(err);
      } finally {
        setDetailLoading(false);
      }
    },
    [handleSessionError]
  );

  const handleAnalyzeLead = async () => {
    if (!detail) return;
    setAiBusy(true);
    setError('');
    try {
      const res = await crmApi.analyzeLead(detail.id);
      setAnalysis(res.analysis);
      showNotice(`AI analysis updated (${res.analysis.priority}).`);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateDraft = async () => {
    if (!detail) return;
    setAiBusy(true);
    setError('');
    try {
      const created = await crmApi.generateLeadDraft(detail.id, draftLang);
      setDrafts((prev) => [created, ...prev]);
      showNotice(`AI draft generated in ${created.language}. Please review before approving.`);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveDraftEdit = async (draftId: string) => {
    if (!detail || !editingDraftText.trim()) return;
    setAiBusy(true);
    setError('');
    try {
      const updated = await crmApi.editLeadDraft(detail.id, draftId, editingDraftText.trim());
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditingDraftId(null);
      setEditingDraftText('');
      showNotice('Draft updated (reset to PENDING_APPROVAL).');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleApproveDraft = async (draftId: string) => {
    if (!detail) return;
    setAiBusy(true);
    setError('');
    try {
      const updated = await crmApi.approveLeadDraft(detail.id, draftId);
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      showNotice('Draft approved. You can now send it manually and mark it sent.');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleMarkDraftSent = async (draftId: string) => {
    if (!detail) return;
    setAiBusy(true);
    setError('');
    try {
      const updated = await crmApi.markLeadDraftSent(detail.id, draftId);
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      showNotice('Draft manually marked as sent.');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setAiBusy(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const data = await crmApi.listLeads();
        if (!active) return;
        setLeads(data);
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

  const handleStatusChange = async (nextStatus: ApiLeadStatus) => {
    if (!detail) return;
    setSaving(true);
    setError('');
    try {
      const updated = await crmApi.updateLeadStatus(detail.id, nextStatus, statusReason);
      setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setDetail((prev) => (prev ? { ...prev, status: updated.status } : prev));
      setStatusReason('');
      showNotice(`Lead status updated to ${updated.status}.`);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !noteInput.trim()) return;
    setSaving(true);
    setError('');
    try {
      const added = await crmApi.addLeadNote(detail.id, noteInput.trim());
      setDetail((prev) => (prev ? { ...prev, notes: [added, ...prev.notes] } : prev));
      setNoteInput('');
      showNotice('Note saved to lead.');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !followUpDate) return;
    setSaving(true);
    setError('');
    try {
      const iso = new Date(followUpDate).toISOString();
      const added = await crmApi.createFollowUp(detail.id, iso, followUpDraft.trim());
      setDetail((prev) =>
        prev ? { ...prev, follow_ups: [...prev.follow_ups, added] } : prev
      );
      setFollowUpDate('');
      setFollowUpDraft('');
      showNotice('Follow-up scheduled.');
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateFollowUpStatus = async (
    followUpId: string,
    status: 'PENDING' | 'COMPLETED' | 'CANCELLED'
  ) => {
    if (!detail) return;
    setSaving(true);
    setError('');
    try {
      const updated = await crmApi.updateFollowUp(detail.id, followUpId, { status });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              follow_ups: prev.follow_ups.map((f) =>
                f.id === updated.id ? updated : f
              ),
            }
          : prev
      );
      await loadLeads();
      showNotice(`Follow-up marked ${updated.status}.`);
    } catch (err) {
      await handleSessionError(err);
    } finally {
      setSaving(false);
    }
  };

  const filteredLeads = leads.filter((lead) => {
    const q = search.toLowerCase();
    const matchSearch =
      lead.customer.full_name.toLowerCase().includes(q) ||
      lead.customer.phone.includes(q) ||
      lead.message.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || lead.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const newCount = leads.filter((l) => l.status === 'NEW').length;
  const contactedCount = leads.filter((l) => l.status === 'CONTACTED').length;
  const trialCount = leads.filter((l) => l.status === 'TRIAL_BOOKED').length;
  const overdueTotal = leads.reduce(
    (sum, l) => sum + (l.overdue_follow_ups_count || 0),
    0
  );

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
                Front-desk Staff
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
          <div className="flex items-center gap-2.5 rounded-lg bg-orange-500/15 px-3 py-2.5 font-medium text-orange-400">
            <Users className="h-4 w-4" /> My Assigned Leads
          </div>
          <p className="px-3 pt-2 text-[11px] text-zinc-500">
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
              Staff Workspace
            </h1>
          </div>
          <button
            type="button"
            onClick={loadLeads}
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

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Assigned Leads</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-white">{leads.length}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">New</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-orange-400">{newCount}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Contacted</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-amber-400">{contactedCount}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Trial Booked</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-sky-400">{trialCount}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
              <p className="text-xs text-zinc-400">Overdue Follow-ups</p>
              <p
                className={`mt-1 font-display text-3xl font-extrabold ${
                  overdueTotal > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {overdueTotal}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search assigned leads..."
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

              {loading ? (
                <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-[#121216] p-12 text-sm text-zinc-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" />
                  Loading your assigned leads...
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-[#121216] p-10 text-center text-sm text-zinc-400">
                  No assigned leads match the current filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredLeads.map((lead) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => loadLeadDetail(lead.id)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selectedLeadId === lead.id
                          ? 'border-orange-500 bg-orange-500/10'
                          : 'border-zinc-800 bg-[#121216] hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-white">{lead.customer.full_name}</p>
                          <p className="text-xs text-zinc-400">
                            {lead.customer.phone} • {lead.enquiry_source}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="rounded-full border border-orange-500/30 bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-300">
                            {lead.status}
                          </span>
                          {(lead.overdue_follow_ups_count || 0) > 0 && (
                            <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                              {lead.overdue_follow_ups_count} overdue
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-zinc-300">{lead.message}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-zinc-800 bg-[#121216] p-5">
                {detailLoading ? (
                  <div className="flex items-center justify-center py-12 text-sm text-zinc-400">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" />
                    Loading lead details...
                  </div>
                ) : !detail ? (
                  <p className="py-12 text-center text-sm text-zinc-400">
                    Select an assigned lead to view customer details, update status, add notes, or
                    schedule follow-ups.
                  </p>
                ) : (
                  <div className="space-y-5">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">
                        {detail.customer.full_name}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        {detail.customer.phone}
                        {detail.customer.email ? ` • ${detail.customer.email}` : ''}
                      </p>
                      {detail.customer.fitness_goal && (
                        <p className="mt-1 text-xs text-orange-300">
                          Goal: {detail.customer.fitness_goal}
                        </p>
                      )}
                      <p className="mt-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-200">
                        {detail.message}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-zinc-800 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Update Status
                      </p>
                      <input
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                        placeholder="Optional reason for status change..."
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {LEAD_STATUSES.map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={saving || detail.status === st}
                            onClick={() => handleStatusChange(st)}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                              detail.status === st
                                ? 'bg-orange-500 text-zinc-950'
                                : 'border border-zinc-700 text-zinc-300 hover:border-orange-500'
                            } disabled:opacity-50`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={handleAddNote} className="space-y-2 border-t border-zinc-800 pt-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        <MessageSquare className="h-3.5 w-3.5" /> Notes ({detail.notes.length})
                      </p>
                      <textarea
                        rows={2}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add call or visit note..."
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={saving || !noteInput.trim()}
                        className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                      >
                        Save Note
                      </button>
                      <div className="max-h-36 space-y-1.5 overflow-y-auto pt-1">
                        {detail.notes.map((n) => (
                          <div
                            key={n.id}
                            className="rounded border border-zinc-800 bg-zinc-950 p-2 text-xs text-zinc-300"
                          >
                            <p>{n.note}</p>
                            <p className="mt-1 text-[10px] text-zinc-500">
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    </form>

                    <form
                      onSubmit={handleAddFollowUp}
                      className="space-y-2 border-t border-zinc-800 pt-4"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        <CalendarClock className="h-3.5 w-3.5" /> Follow-ups ({detail.follow_ups.length})
                      </p>
                      <input
                        type="datetime-local"
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                      <input
                        value={followUpDraft}
                        onChange={(e) => setFollowUpDraft(e.target.value)}
                        placeholder="Optional follow-up note..."
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={saving || !followUpDate}
                        className="rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50"
                      >
                        Schedule Follow-up
                      </button>
                      <div className="max-h-40 space-y-1.5 overflow-y-auto pt-1">
                        {detail.follow_ups.map((f) => (
                          <div
                            key={f.id}
                            className={`rounded border p-2 text-xs text-zinc-300 ${
                              f.is_overdue
                                ? 'border-red-500/40 bg-red-500/10'
                                : 'border-zinc-800 bg-zinc-950'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`font-medium ${
                                  f.is_overdue ? 'text-red-300' : 'text-orange-300'
                                }`}
                              >
                                {new Date(f.follow_up_date).toLocaleString()} • {f.status}
                                {f.is_overdue ? ' (OVERDUE)' : ''}
                              </p>
                              {f.status !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleUpdateFollowUpStatus(f.id, 'COMPLETED')}
                                  className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                                >
                                  Done
                                </button>
                              )}
                            </div>
                            {f.message_draft && (
                              <p className="mt-0.5 text-zinc-400">{f.message_draft}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </form>

                    {detail.trial_bookings && detail.trial_bookings.length > 0 && (
                      <div className="space-y-2 border-t border-zinc-800 pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Trial Bookings ({detail.trial_bookings.length})
                        </p>
                        {detail.trial_bookings.map((tb) => (
                          <div
                            key={tb.id}
                            className="rounded border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-300"
                          >
                            <p className="font-semibold text-white">
                              {tb.booking_reference} • {tb.booking_status}
                            </p>
                            <p className="text-zinc-400">
                              Payment: {tb.payment_status}
                              {tb.slot_date ? ` • ${tb.slot_date}` : ''}
                              {tb.start_time && tb.end_time
                                ? ` (${tb.start_time}–${tb.end_time})`
                                : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* AI Lead Analysis */}
                    <div className="space-y-2 border-t border-zinc-800 pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          <Sparkles className="h-3.5 w-3.5 text-orange-400" /> AI Lead Analysis
                        </p>
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={handleAnalyzeLead}
                          className="rounded border border-orange-500/40 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50"
                        >
                          {aiBusy ? 'Running...' : analysis ? 'Re-analyze' : 'Analyze'}
                        </button>
                      </div>
                      {!analysis ? (
                        <p className="text-xs text-zinc-500">No AI analysis recorded for this lead yet.</p>
                      ) : (
                        <div className="space-y-1 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-orange-300">Priority: {analysis.priority}</span>
                            <span className="font-mono text-[10px] text-zinc-500">{analysis.analysis_status}</span>
                          </div>
                          {analysis.reason && <p className="text-zinc-300">{analysis.reason}</p>}
                          {analysis.suggested_next_action && (
                            <p className="text-zinc-400">Next: {analysis.suggested_next_action}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* AI Follow-up Drafts (manual approval + manual send only) */}
                    <div className="space-y-2 border-t border-zinc-800 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          AI Follow-up Drafts ({drafts.length})
                        </p>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={draftLang}
                            onChange={(e) =>
                              setDraftLang(e.target.value as 'English' | 'Tamil' | 'Tanglish')
                            }
                            className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-white"
                          >
                            <option value="English">English</option>
                            <option value="Tamil">Tamil</option>
                            <option value="Tanglish">Tanglish</option>
                          </select>
                          <button
                            type="button"
                            disabled={aiBusy}
                            onClick={handleGenerateDraft}
                            className="rounded bg-orange-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                          >
                            Generate
                          </button>
                        </div>
                      </div>
                      {drafts.length === 0 ? (
                        <p className="text-xs text-zinc-500">No drafts generated yet.</p>
                      ) : (
                        <div className="max-h-56 space-y-2 overflow-y-auto pt-1">
                          {drafts.map((d) => (
                            <div
                              key={d.id}
                              className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-orange-300">
                                  {d.language} • {d.is_marked_sent ? 'SENT' : d.approval_status}
                                </span>
                                {d.subject && (
                                  <span className="truncate text-[10px] text-zinc-500">{d.subject}</span>
                                )}
                              </div>
                              {editingDraftId === d.id ? (
                                <div className="space-y-1.5">
                                  <textarea
                                    rows={3}
                                    value={editingDraftText}
                                    onChange={(e) => setEditingDraftText(e.target.value)}
                                    className="w-full rounded border border-zinc-700 bg-[#121216] p-2 text-xs text-white"
                                  />
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      disabled={aiBusy}
                                      onClick={() => handleSaveDraftEdit(d.id)}
                                      className="rounded bg-orange-500 px-2.5 py-1 text-[10px] font-bold text-zinc-950"
                                    >
                                      Save Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingDraftId(null);
                                        setEditingDraftText('');
                                      }}
                                      className="rounded border border-zinc-700 px-2.5 py-1 text-[10px] text-zinc-300"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <p className="whitespace-pre-line text-zinc-200">{d.draft_content}</p>
                              )}
                              {!d.is_marked_sent && editingDraftId !== d.id && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    disabled={aiBusy}
                                    onClick={() => {
                                      setEditingDraftId(d.id);
                                      setEditingDraftText(d.draft_content);
                                    }}
                                    className="rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-orange-500"
                                  >
                                    Edit
                                  </button>
                                  {d.approval_status !== 'APPROVED' && d.approval_status !== 'BLOCKED_DNC' && (
                                    <button
                                      type="button"
                                      disabled={aiBusy}
                                      onClick={() => handleApproveDraft(d.id)}
                                      className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {d.approval_status === 'APPROVED' && (
                                    <button
                                      type="button"
                                      disabled={aiBusy}
                                      onClick={() => handleMarkDraftSent(d.id)}
                                      className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300"
                                    >
                                      <Send className="h-2.5 w-2.5" /> Mark Sent
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function StaffDashboardPage() {
  return (
    <AuthGuard requiredRole="STAFF">
      {(profile) => <StaffDashboardContent profile={profile} />}
    </AuthGuard>
  );
}
