'use client';

import React from 'react';
import {
  Eye,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  SiteContentData,
  loadSiteContent,
  restoreDefaultSiteContent,
  saveSiteContent,
} from '@/lib/siteContentStore';
import { FAQ, MembershipPlan, Offer } from '@/types';
import { formatCurrency } from '@/lib/utils';

type CmsTab = 'hero' | 'contact' | 'trainers' | 'faqs';

interface OwnerCmsPanelProps {
  mode: 'cms' | 'plans_offers';
  onSaved?: (summary: string) => void;
}

export function OwnerCmsPanel({ mode, onSaved }: OwnerCmsPanelProps) {
  const [tab, setTab] = React.useState<CmsTab>('hero');
  const [draft, setDraft] = React.useState<SiteContentData>(() => loadSiteContent());
  const [showPreview, setShowPreview] = React.useState(false);
  const [notice, setNotice] = React.useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleSave = () => {
    saveSiteContent(draft);
    flash('Saved! Changes are now LIVE on the public FITZONE website and persist across refreshes.');
    onSaved?.('Published live content to localStorage');
  };

  const handleCancel = () => {
    setDraft(loadSiteContent());
    setShowPreview(false);
    flash('Unsaved edits discarded.');
  };

  const handleRestoreDefaults = () => {
    const defaults = restoreDefaultSiteContent();
    setDraft(defaults);
    setShowPreview(false);
    flash('Restored default FITZONE website content.');
    onSaved?.('Restored default website content');
  };

  const updatePlan = (id: string, patch: Partial<MembershipPlan>) => {
    setDraft((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        if (typeof patch.basePrice === 'number' || typeof patch.gstPercent === 'number') {
          const base = Number(next.basePrice) || 0;
          const gstPct = Number(next.gstPercent) || 0;
          const gstAmount = Math.round((base * gstPct) / 100);
          next.gstAmount = gstAmount;
          next.totalPrice = base + gstAmount;
        }
        return next;
      }),
    }));
  };

  const addPlan = () => {
    const newPlan: MembershipPlan = {
      id: `plan-${Date.now()}`,
      name: 'New Plan',
      slug: `plan-${Date.now()}`,
      durationMonths: 6,
      durationLabel: '6 Months',
      basePrice: 8000,
      gstPercent: 18,
      gstAmount: 1440,
      totalPrice: 9440,
      tagline: 'Custom membership plan',
      features: ['Full gym floor access', 'Locker & shower facility'],
    };
    setDraft((prev) => ({ ...prev, plans: [...prev.plans, newPlan] }));
  };

  const removePlan = (id: string) => {
    if (draft.plans.length <= 1) {
      flash('At least one membership plan is required.');
      return;
    }
    setDraft((prev) => ({ ...prev, plans: prev.plans.filter((p) => p.id !== id) }));
  };

  const updateOffer = (id: string, patch: Partial<Offer>) => {
    setDraft((prev) => ({
      ...prev,
      offers: prev.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  };

  const addOffer = () => {
    const newOffer: Offer = {
      id: `off-${Date.now()}`,
      title: 'New Special Offer',
      code: 'FITNEW',
      discountLabel: '10% OFF',
      description: 'Limited-time promotional offer.',
      terms: ['Valid for new members only.'],
      validFrom: '2026-12-01',
      validUntil: '2027-03-31',
      isActive: true,
    };
    setDraft((prev) => ({ ...prev, offers: [newOffer, ...prev.offers] }));
  };

  const removeOffer = (id: string) => {
    setDraft((prev) => ({ ...prev, offers: prev.offers.filter((o) => o.id !== id) }));
  };

  const addFaq = () => {
    const newFaq: FAQ = {
      id: `faq-${Date.now()}`,
      category: 'Membership',
      question: 'New FAQ question?',
      answer: 'Enter the answer here.',
      sourcePage: '/',
    };
    setDraft((prev) => ({ ...prev, faqs: [newFaq, ...prev.faqs] }));
  };

  const removeFaq = (id: string) => {
    setDraft((prev) => ({ ...prev, faqs: prev.faqs.filter((f) => f.id !== id) }));
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#121216] p-4">
        <div>
          <h2 className="text-base font-bold text-white">
            {mode === 'cms'
              ? 'Live Website Content Editor (Owner Only)'
              : 'Membership Plans & Special Offers (Owner Only)'}
          </h2>
          <p className="text-xs text-zinc-400">
            Saved changes immediately update the public FITZONE website and persist via localStorage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-white hover:border-orange-500"
          >
            {showPreview ? <X className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPreview ? 'Close Preview' : 'Preview Changes'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore Default Content
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400"
          >
            <Save className="h-3.5 w-3.5" /> Save Changes
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {notice}
        </div>
      )}

      {/* Live Preview Panel */}
      {showPreview && (
        <div className="rounded-2xl border border-orange-500/40 bg-[#0B0B0D] p-6 space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-orange-400">
            Live Preview (Unsaved Draft)
          </p>
          {mode === 'cms' ? (
            <div className="space-y-3">
              <h3 className="font-display text-3xl font-black uppercase text-white">
                {draft.content.heroTitle}
              </h3>
              <p className="max-w-2xl text-sm text-zinc-300">{draft.content.heroSubtitle}</p>
              <span className="inline-block rounded bg-orange-500 px-4 py-2 text-xs font-bold uppercase text-zinc-950">
                {draft.heroCtaText}
              </span>
              <div className="grid gap-3 pt-3 text-xs text-zinc-400 sm:grid-cols-2 border-t border-zinc-800">
                <div>
                  <strong className="text-white">About:</strong> {draft.content.introText}
                </div>
                <div className="space-y-1">
                  <p><strong className="text-white">Phone:</strong> {draft.content.phone}</p>
                  <p><strong className="text-white">Email:</strong> {draft.content.email}</p>
                  <p><strong className="text-white">Mon–Fri:</strong> {draft.hours.weekdays}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {draft.plans.map((p) => (
                <div key={p.id} className="rounded-xl border border-zinc-800 bg-[#171719] p-4">
                  <p className="font-display text-xl font-bold text-white">{p.name}</p>
                  <p className="text-2xl font-black text-orange-400">{formatCurrency(p.totalPrice)}</p>
                  <p className="text-[11px] text-zinc-400">{p.durationLabel} • incl. {p.gstPercent}% GST</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'cms' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['hero', 'Hero & About'],
                ['contact', 'Hours & Contact'],
                ['trainers', `Trainers (${draft.trainers.length})`],
                ['faqs', `FAQs (${draft.faqs.length})`],
              ] as [CmsTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-orange-500 text-zinc-950'
                    : 'border border-zinc-800 bg-[#121216] text-zinc-300 hover:border-orange-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'hero' && (
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Brand Name</label>
                  <input
                    value={draft.content.brandName}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content: { ...draft.content, brandName: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Hero CTA Button Text</label>
                  <input
                    value={draft.heroCtaText}
                    onChange={(e) => setDraft({ ...draft, heroCtaText: e.target.value })}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Hero Heading</label>
                <input
                  value={draft.content.heroTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      content: { ...draft.content, heroTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Hero Description</label>
                <textarea
                  rows={3}
                  value={draft.content.heroSubtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      content: { ...draft.content, heroSubtitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">About FITZONE Content</label>
                <textarea
                  rows={4}
                  value={draft.content.introText}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      content: { ...draft.content, introText: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          )}

          {tab === 'contact' && (
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Phone Number</label>
                  <input
                    value={draft.content.phone}
                    onChange={(e) =>
                      setDraft({ ...draft, content: { ...draft.content, phone: e.target.value } })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Email Address</label>
                  <input
                    value={draft.content.email}
                    onChange={(e) =>
                      setDraft({ ...draft, content: { ...draft.content, email: e.target.value } })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Gym Address</label>
                <input
                  value={draft.content.address}
                  onChange={(e) =>
                    setDraft({ ...draft, content: { ...draft.content, address: e.target.value } })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Mon–Fri Hours</label>
                  <input
                    value={draft.hours.weekdays}
                    onChange={(e) =>
                      setDraft({ ...draft, hours: { ...draft.hours, weekdays: e.target.value } })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Saturday Hours</label>
                  <input
                    value={draft.hours.saturday}
                    onChange={(e) =>
                      setDraft({ ...draft, hours: { ...draft.hours, saturday: e.target.value } })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Sunday Hours</label>
                  <input
                    value={draft.hours.sunday}
                    onChange={(e) =>
                      setDraft({ ...draft, hours: { ...draft.hours, sunday: e.target.value } })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'trainers' && (
            <div className="grid gap-4 md:grid-cols-2">
              {draft.trainers.map((t, idx) => (
                <div key={t.id} className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">Name</label>
                      <input
                        value={t.name}
                        onChange={(e) => {
                          const next = [...draft.trainers];
                          next[idx] = { ...t, name: e.target.value };
                          setDraft({ ...draft, trainers: next });
                        }}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">Role</label>
                      <input
                        value={t.role}
                        onChange={(e) => {
                          const next = [...draft.trainers];
                          next[idx] = { ...t, role: e.target.value };
                          setDraft({ ...draft, trainers: next });
                        }}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Specialization</label>
                    <input
                      value={t.specialization}
                      onChange={(e) => {
                        const next = [...draft.trainers];
                        next[idx] = { ...t, specialization: e.target.value };
                        setDraft({ ...draft, trainers: next });
                      }}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Bio</label>
                    <textarea
                      rows={2}
                      value={t.bio}
                      onChange={(e) => {
                        const next = [...draft.trainers];
                        next[idx] = { ...t, bio: e.target.value };
                        setDraft({ ...draft, trainers: next });
                      }}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'faqs' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={addFaq}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5 text-orange-400" /> Add FAQ Question
              </button>
              <div className="space-y-3">
                {draft.faqs.slice(0, 12).map((faq, idx) => (
                  <div key={faq.id} className="space-y-2 rounded-2xl border border-zinc-800 bg-[#121216] p-4">
                    <div className="flex items-start gap-2">
                      <input
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...draft.faqs];
                          next[idx] = { ...faq, question: e.target.value };
                          setDraft({ ...draft, faqs: next });
                        }}
                        className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-medium text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeFaq(faq.id)}
                        className="rounded-lg border border-red-500/30 p-2 text-red-400 hover:bg-red-500/10"
                        aria-label="Delete FAQ"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => {
                        const next = [...draft.faqs];
                        next[idx] = { ...faq, answer: e.target.value };
                        setDraft({ ...draft, faqs: next });
                      }}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Membership Plans & Special Offers Mode */
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase text-white">
                Membership Plans ({draft.plans.length})
              </h3>
              <button
                type="button"
                onClick={addPlan}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5 text-orange-400" /> Add Plan
              </button>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {draft.plans.map((plan) => (
                <div key={plan.id} className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={plan.name}
                      onChange={(e) => updatePlan(plan.id, { name: e.target.value })}
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() => removePlan(plan.id)}
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10"
                      aria-label={`Remove ${plan.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">Base Price (₹)</label>
                      <input
                        type="number"
                        value={plan.basePrice}
                        onChange={(e) =>
                          updatePlan(plan.id, { basePrice: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">Duration</label>
                      <input
                        value={plan.durationLabel}
                        onChange={(e) => updatePlan(plan.id, { durationLabel: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-orange-400">
                    Total incl. {plan.gstPercent}% GST: <strong>{formatCurrency(plan.totalPrice)}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase text-white">
                Special Offers ({draft.offers.length})
              </h3>
              <button
                type="button"
                onClick={addOffer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5 text-orange-400" /> Add Offer
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {draft.offers.map((offer) => (
                <div key={offer.id} className="space-y-2.5 rounded-2xl border border-zinc-800 bg-[#121216] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={offer.title}
                      onChange={(e) => updateOffer(offer.id, { title: e.target.value })}
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeOffer(offer.id)}
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10"
                      aria-label={`Remove ${offer.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={offer.code}
                      onChange={(e) => updateOffer(offer.id, { code: e.target.value })}
                      placeholder="Code"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-orange-400"
                    />
                    <input
                      value={offer.discountLabel}
                      onChange={(e) => updateOffer(offer.id, { discountLabel: e.target.value })}
                      placeholder="Discount label"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={offer.description}
                    onChange={(e) => updateOffer(offer.id, { description: e.target.value })}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={offer.isActive}
                      onChange={(e) => updateOffer(offer.id, { isActive: e.target.checked })}
                      className="rounded border-zinc-600 bg-zinc-950 text-orange-500"
                    />
                    Active on public website
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
