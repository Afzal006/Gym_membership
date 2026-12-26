'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, History, Loader2, Plus, RefreshCw, Save } from 'lucide-react';
import {
  CmsContentVersion,
  CmsFacility,
  CmsFaq,
  CmsGymSetting,
  CmsOffer,
  CmsPlan,
  CmsTrainer,
  CmsWebsiteContent,
  ownerCmsApi,
} from '@/lib/cmsApi';

type CmsTab = 'content' | 'plans' | 'offers' | 'trainers' | 'facilities' | 'faqs' | 'settings';

interface OwnerCmsPanelProps {
  mode: 'cms' | 'plans_offers';
  onSaved?: (summary: string) => void;
}

export function OwnerCmsPanel({ mode, onSaved }: OwnerCmsPanelProps) {
  const [tab, setTab] = React.useState<CmsTab>(mode === 'plans_offers' ? 'plans' : 'content');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const [content, setContent] = React.useState<CmsWebsiteContent[]>([]);
  const [versions, setVersions] = React.useState<CmsContentVersion[]>([]);
  const [plans, setPlans] = React.useState<CmsPlan[]>([]);
  const [offers, setOffers] = React.useState<CmsOffer[]>([]);
  const [trainers, setTrainers] = React.useState<CmsTrainer[]>([]);
  const [facilities, setFacilities] = React.useState<CmsFacility[]>([]);
  const [faqs, setFaqs] = React.useState<CmsFaq[]>([]);
  const [settings, setSettings] = React.useState<CmsGymSetting[]>([]);

  // Forms
  const [sectionKey, setSectionKey] = React.useState('hero');
  const [contentJsonText, setContentJsonText] = React.useState('{\n  "headline": "Build Your Stronger Self"\n}');
  const [contentPublished, setContentPublished] = React.useState(true);

  const [planForm, setPlanForm] = React.useState({ name: '', description: '', price: '', duration_months: '1', includes: '' });
  const [offerForm, setOfferForm] = React.useState({ title: '', description: '', discount: '', start_date: '', end_date: '' });
  const [trainerForm, setTrainerForm] = React.useState({ full_name: '', designation: '', experience: '', bio: '', image_url: '' });
  const [facilityForm, setFacilityForm] = React.useState({ name: '', description: '', image_url: '' });
  const [faqForm, setFaqForm] = React.useState({ question: '', answer: '', language: 'English', display_order: '0' });
  const [settingKey, setSettingKey] = React.useState('timings');
  const [settingJsonText, setSettingJsonText] = React.useState('{\n  "weekdays": "5:30 AM - 10:30 PM"\n}');

  const notify = (msg: string) => {
    setNotice(msg);
    onSaved?.(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [c, p, o, t, fac, f, s] = await Promise.all([
        ownerCmsApi.listContent(),
        ownerCmsApi.listPlans(),
        ownerCmsApi.listOffers(),
        ownerCmsApi.listTrainers(),
        ownerCmsApi.listFacilities(),
        ownerCmsApi.listFaqs(),
        ownerCmsApi.listSettings(),
      ]);
      setContent(c);
      setPlans(p);
      setOffers(o);
      setTrainers(t);
      setFacilities(fac);
      setFaqs(f);
      setSettings(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load CMS records.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [c, p, o, t, fac, f, s] = await Promise.all([
          ownerCmsApi.listContent(),
          ownerCmsApi.listPlans(),
          ownerCmsApi.listOffers(),
          ownerCmsApi.listTrainers(),
          ownerCmsApi.listFacilities(),
          ownerCmsApi.listFaqs(),
          ownerCmsApi.listSettings(),
        ]);
        if (!active) return;
        setContent(c);
        setPlans(p);
        setOffers(o);
        setTrainers(t);
        setFacilities(fac);
        setFaqs(f);
        setSettings(s);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load CMS records.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const tabs: { key: CmsTab; label: string }[] = [
    { key: 'content', label: 'Website Content' },
    { key: 'plans', label: 'Plans' },
    { key: 'offers', label: 'Offers' },
    { key: 'trainers', label: 'Trainers' },
    { key: 'facilities', label: 'Facilities' },
    { key: 'faqs', label: 'FAQs' },
    { key: 'settings', label: 'Settings' },
  ];

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const parsed = JSON.parse(contentJsonText) as Record<string, unknown>;
      await ownerCmsApi.upsertContent(sectionKey.trim(), parsed, contentPublished);
      await loadAll();
      notify(`Saved content section "${sectionKey}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON or save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadVersions = async (key: string) => {
    setError('');
    try {
      const rows = await ownerCmsApi.listContentVersions(key);
      setVersions(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load version history.');
    }
  };

  const handleSaveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const parsed = JSON.parse(settingJsonText) as Record<string, unknown>;
      await ownerCmsApi.upsertSetting(settingKey.trim(), parsed);
      await loadAll();
      notify(`Saved gym setting "${settingKey}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON or save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? 'bg-orange-500 text-zinc-950'
                  : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-orange-500/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-[#121216] p-10 text-sm text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-500" /> Loading CMS records from Supabase...
        </div>
      ) : tab === 'content' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleSaveContent} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Upsert Website Section</h3>
            <input value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} placeholder="Section key (e.g. hero, about)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <textarea rows={6} value={contentJsonText} onChange={(e) => setContentJsonText(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white" />
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input type="checkbox" checked={contentPublished} onChange={(e) => setContentPublished(e.target.checked)} />
              Published (visible publicly)
            </label>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50">
              <Save className="h-3.5 w-3.5" /> Save Section
            </button>
          </form>
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Saved Sections ({content.length})</h3>
            {content.length === 0 ? (
              <p className="text-xs text-zinc-400">No website content sections saved yet.</p>
            ) : (
              content.map((row) => (
                <div key={row.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-white">{row.section_key}</p>
                    <p className="text-zinc-400">{row.is_published ? 'Published' : 'Draft'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setSectionKey(row.section_key); setContentJsonText(JSON.stringify(row.content_json, null, 2)); setContentPublished(row.is_published); }} className="rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:border-orange-500">Edit</button>
                    <button type="button" onClick={() => handleLoadVersions(row.section_key)} className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:border-orange-500"><History className="h-3 w-3" /> Versions</button>
                  </div>
                </div>
              ))
            )}
            {versions.length > 0 && (
              <div className="border-t border-zinc-800 pt-3">
                <p className="mb-2 text-xs font-semibold text-orange-400">Version History ({versions.length})</p>
                {versions.map((v) => (
                  <div key={v.id} className="mb-1.5 rounded border border-zinc-800 bg-zinc-950 p-2 font-mono text-[10px] text-zinc-400">
                    {new Date(v.created_at).toLocaleString()}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'plans' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={async (e) => {
            e.preventDefault(); setSaving(true); setError('');
            try {
              await ownerCmsApi.createPlan({
                name: planForm.name,
                description: planForm.description || undefined,
                price: Number(planForm.price),
                duration_months: Number(planForm.duration_months),
                includes_json: planForm.includes.split(',').map((s) => s.trim()).filter(Boolean),
                is_active: true,
              });
              setPlanForm({ name: '', description: '', price: '', duration_months: '1', includes: '' });
              await loadAll(); notify('Membership plan created.');
            } catch (err) { setError(err instanceof Error ? err.message : 'Failed to create plan.'); } finally { setSaving(false); }
          }} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Add Membership Plan</h3>
            <input required value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} placeholder="Plan name" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" step="0.01" value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} placeholder="Price (INR, GST incl.)" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              <input required type="number" min="1" value={planForm.duration_months} onChange={(e) => setPlanForm({ ...planForm, duration_months: e.target.value })} placeholder="Months" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <input value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} placeholder="Description" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input value={planForm.includes} onChange={(e) => setPlanForm({ ...planForm, includes: e.target.value })} placeholder="Includes (comma separated)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Plus className="h-3.5 w-3.5" /> Add Plan</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Plans ({plans.length})</h3>
            {plans.length === 0 ? <p className="text-xs text-zinc-400">No plans yet.</p> : plans.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">{p.name} — ₹{p.price} ({p.duration_months} mo)</p>
                  <p className="text-zinc-400">{p.is_active ? 'Active' : 'Inactive'}</p>
                </div>
                {p.is_active && <button type="button" onClick={async () => { await ownerCmsApi.deactivatePlan(p.id); await loadAll(); notify('Plan deactivated.'); }} className="rounded border border-red-500/40 px-2 py-1 text-red-300">Deactivate</button>}
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'offers' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={async (e) => {
            e.preventDefault(); setSaving(true); setError('');
            try {
              await ownerCmsApi.createOffer({ ...offerForm, description: offerForm.description || undefined, is_active: true });
              setOfferForm({ title: '', description: '', discount: '', start_date: '', end_date: '' });
              await loadAll(); notify('Offer created.');
            } catch (err) { setError(err instanceof Error ? err.message : 'Failed to create offer.'); } finally { setSaving(false); }
          }} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Add Offer</h3>
            <input required value={offerForm.title} onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })} placeholder="Offer title" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input required value={offerForm.discount} onChange={(e) => setOfferForm({ ...offerForm, discount: e.target.value })} placeholder="Discount label (e.g. 15% OFF)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="date" value={offerForm.start_date} onChange={(e) => setOfferForm({ ...offerForm, start_date: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
              <input required type="date" value={offerForm.end_date} onChange={(e) => setOfferForm({ ...offerForm, end_date: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <input value={offerForm.description} onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })} placeholder="Description" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Plus className="h-3.5 w-3.5" /> Add Offer</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Offers ({offers.length})</h3>
            {offers.length === 0 ? <p className="text-xs text-zinc-400">No offers yet.</p> : offers.map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">{o.title} ({o.discount})</p>
                  <p className="text-zinc-400">{o.start_date} → {o.end_date} • {o.is_active ? 'Active' : 'Inactive'}</p>
                </div>
                {o.is_active && <button type="button" onClick={async () => { await ownerCmsApi.deactivateOffer(o.id); await loadAll(); notify('Offer deactivated.'); }} className="rounded border border-red-500/40 px-2 py-1 text-red-300">Deactivate</button>}
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'trainers' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={async (e) => {
            e.preventDefault(); setSaving(true); setError('');
            try {
              await ownerCmsApi.createTrainer({ ...trainerForm, experience: trainerForm.experience || undefined, bio: trainerForm.bio || undefined, image_url: trainerForm.image_url || undefined, is_active: true });
              setTrainerForm({ full_name: '', designation: '', experience: '', bio: '', image_url: '' });
              await loadAll(); notify('Trainer added.');
            } catch (err) { setError(err instanceof Error ? err.message : 'Failed to add trainer.'); } finally { setSaving(false); }
          }} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Add Trainer</h3>
            <input required value={trainerForm.full_name} onChange={(e) => setTrainerForm({ ...trainerForm, full_name: e.target.value })} placeholder="Full name" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input required value={trainerForm.designation} onChange={(e) => setTrainerForm({ ...trainerForm, designation: e.target.value })} placeholder="Designation" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input value={trainerForm.experience} onChange={(e) => setTrainerForm({ ...trainerForm, experience: e.target.value })} placeholder="Experience" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input value={trainerForm.image_url} onChange={(e) => setTrainerForm({ ...trainerForm, image_url: e.target.value })} placeholder="Image URL (from Images tab)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <textarea rows={2} value={trainerForm.bio} onChange={(e) => setTrainerForm({ ...trainerForm, bio: e.target.value })} placeholder="Bio" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Plus className="h-3.5 w-3.5" /> Add Trainer</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Trainers ({trainers.length})</h3>
            {trainers.length === 0 ? <p className="text-xs text-zinc-400">No trainers yet.</p> : trainers.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">{t.full_name} — {t.designation}</p>
                  <p className="text-zinc-400">{t.is_active ? 'Active' : 'Inactive'}</p>
                </div>
                {t.is_active && <button type="button" onClick={async () => { await ownerCmsApi.deactivateTrainer(t.id); await loadAll(); notify('Trainer deactivated.'); }} className="rounded border border-red-500/40 px-2 py-1 text-red-300">Deactivate</button>}
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'facilities' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={async (e) => {
            e.preventDefault(); setSaving(true); setError('');
            try {
              await ownerCmsApi.createFacility({ ...facilityForm, description: facilityForm.description || undefined, image_url: facilityForm.image_url || undefined, is_active: true });
              setFacilityForm({ name: '', description: '', image_url: '' });
              await loadAll(); notify('Facility added.');
            } catch (err) { setError(err instanceof Error ? err.message : 'Failed to add facility.'); } finally { setSaving(false); }
          }} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Add Facility</h3>
            <input required value={facilityForm.name} onChange={(e) => setFacilityForm({ ...facilityForm, name: e.target.value })} placeholder="Facility name" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <input value={facilityForm.image_url} onChange={(e) => setFacilityForm({ ...facilityForm, image_url: e.target.value })} placeholder="Image URL (from Images tab)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <textarea rows={2} value={facilityForm.description} onChange={(e) => setFacilityForm({ ...facilityForm, description: e.target.value })} placeholder="Description" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Plus className="h-3.5 w-3.5" /> Add Facility</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Facilities ({facilities.length})</h3>
            {facilities.length === 0 ? <p className="text-xs text-zinc-400">No facilities yet.</p> : facilities.map((fac) => (
              <div key={fac.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">{fac.name}</p>
                  <p className="text-zinc-400">{fac.is_active ? 'Active' : 'Inactive'}</p>
                </div>
                {fac.is_active && <button type="button" onClick={async () => { await ownerCmsApi.deactivateFacility(fac.id); await loadAll(); notify('Facility deactivated.'); }} className="rounded border border-red-500/40 px-2 py-1 text-red-300">Deactivate</button>}
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'faqs' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={async (e) => {
            e.preventDefault(); setSaving(true); setError('');
            try {
              await ownerCmsApi.createFaq({ question: faqForm.question, answer: faqForm.answer, language: faqForm.language, display_order: Number(faqForm.display_order || 0), is_published: true });
              setFaqForm({ question: '', answer: '', language: 'English', display_order: '0' });
              await loadAll(); notify('FAQ created.');
            } catch (err) { setError(err instanceof Error ? err.message : 'Failed to create FAQ.'); } finally { setSaving(false); }
          }} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Add FAQ</h3>
            <input required value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} placeholder="Question" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <textarea required rows={3} value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} placeholder="Answer" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-2 gap-2">
              <select value={faqForm.language} onChange={(e) => setFaqForm({ ...faqForm, language: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
                <option value="English">English</option>
                <option value="Tamil">Tamil</option>
                <option value="Tanglish">Tanglish</option>
              </select>
              <input type="number" value={faqForm.display_order} onChange={(e) => setFaqForm({ ...faqForm, display_order: e.target.value })} placeholder="Order" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Plus className="h-3.5 w-3.5" /> Add FAQ</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">FAQs ({faqs.length})</h3>
            {faqs.length === 0 ? <p className="text-xs text-zinc-400">No FAQs yet.</p> : faqs.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">[{f.language}] {f.question}</p>
                  <p className="text-zinc-400">{f.is_published ? 'Published' : 'Unpublished'}</p>
                </div>
                {f.is_published && <button type="button" onClick={async () => { await ownerCmsApi.unpublishFaq(f.id); await loadAll(); notify('FAQ unpublished.'); }} className="shrink-0 rounded border border-red-500/40 px-2 py-1 text-red-300">Unpublish</button>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleSaveSetting} className="space-y-3 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Upsert Gym Setting</h3>
            <input value={settingKey} onChange={(e) => setSettingKey(e.target.value)} placeholder="Setting key (timings, contact, brand...)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            <textarea rows={6} value={settingJsonText} onChange={(e) => setSettingJsonText(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950"><Save className="h-3.5 w-3.5" /> Save Setting</button>
          </form>
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#121216] p-5">
            <h3 className="font-display text-base font-bold text-white">Settings ({settings.length})</h3>
            {settings.length === 0 ? <p className="text-xs text-zinc-400">No settings yet.</p> : settings.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <span className="font-semibold text-white">{s.setting_key}</span>
                <button type="button" onClick={() => { setSettingKey(s.setting_key); setSettingJsonText(JSON.stringify(s.setting_value, null, 2)); }} className="rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:border-orange-500">Edit</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
