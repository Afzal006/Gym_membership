'use client';

import React from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  DEFAULT_ABOUT_IMAGE,
  DEFAULT_HERO_IMAGE,
  SiteContentData,
  loadSiteContent,
  restoreDefaultSiteContent,
  saveSiteContent,
} from '@/lib/siteContentStore';
import { deleteImageBlob } from '@/lib/imageDb';
import { GalleryItem, Trainer } from '@/types';
import { ImageUploader } from '@/components/owner/ImageUploader';

type MediaTab = 'gallery' | 'trainers' | 'facilities' | 'other';

const GALLERY_CATEGORIES: GalleryItem['category'][] = [
  'Strength Zone',
  'Cardio',
  'Functional',
  'Classes',
  'Interior',
];

export function OwnerImagesPanel() {
  const [tab, setTab] = React.useState<MediaTab>('gallery');
  const [draft, setDraft] = React.useState<SiteContentData>(() => loadSiteContent());
  const [notice, setNotice] = React.useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleSave = () => {
    saveSiteContent(draft);
    flash('Saved! All images and trainer profiles are now live on the public website.');
  };

  const handleCancel = () => {
    setDraft(loadSiteContent());
    flash('Unsaved image changes discarded.');
  };

  const handleRestore = () => {
    const defaults = restoreDefaultSiteContent();
    setDraft(defaults);
    flash('Restored default FITZONE website images and trainer profiles.');
  };

  const addGalleryItem = () => {
    const item: GalleryItem = {
      id: `gal-${Date.now()}`,
      title: 'New Gym Photo',
      category: 'Strength Zone',
      imageUrl: '',
      caption: 'Add a short description for this photo.',
    };
    setDraft((prev) => ({ ...prev, gallery: [item, ...prev.gallery] }));
  };

  const removeGalleryItem = (item: GalleryItem) => {
    if (item.imageUrl) void deleteImageBlob(item.imageUrl);
    setDraft((prev) => ({
      ...prev,
      gallery: prev.gallery.filter((g) => g.id !== item.id),
    }));
  };

  const addTrainer = () => {
    const trainer: Trainer = {
      id: `tr-${Date.now()}`,
      name: 'New Coach',
      role: 'Certified Trainer',
      specialization: 'Strength & Conditioning',
      experienceYears: 4,
      experienceLabel: '4 Years Experience',
      bio: 'Dedicated coach focused on safe progression and consistency.',
      certifications: ['ACE-CPT'],
      photoUrl: '',
      languages: ['English', 'Tamil'],
      shift: 'Morning & Evening',
    };
    setDraft((prev) => ({ ...prev, trainers: [...prev.trainers, trainer] }));
  };

  const removeTrainer = (trainer: Trainer) => {
    if (draft.trainers.length <= 1) {
      flash('At least one trainer profile is required.');
      return;
    }
    if (trainer.photoUrl) void deleteImageBlob(trainer.photoUrl);
    setDraft((prev) => ({
      ...prev,
      trainers: prev.trainers.filter((t) => t.id !== trainer.id),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Header / Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#121216] p-4">
        <div>
          <h2 className="text-base font-bold text-white">Website Images &amp; Gallery (Owner Only)</h2>
          <p className="text-xs text-zinc-400">
            Upload, replace, or remove images. Saved changes update the public website immediately
            and persist via IndexedDB + localStorage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleRestore}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore Defaults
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

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['gallery', `Gym Gallery Images (${draft.gallery.length})`],
            ['trainers', `Trainer Profile Images (${draft.trainers.length})`],
            ['facilities', `Facilities Images (${draft.facilities.length})`],
            ['other', 'Other Website Images'],
          ] as [MediaTab, string][]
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

      {/* 1. Gym Gallery */}
      {tab === 'gallery' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={addGalleryItem}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5 text-orange-400" /> Add Gym Gallery Image
          </button>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {draft.gallery.map((item, idx) => (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-4"
              >
                <ImageUploader
                  label={`Gallery Photo ${idx + 1}`}
                  value={item.imageUrl}
                  keyPrefix="gallery"
                  onChange={(newRef) => {
                    const next = [...draft.gallery];
                    next[idx] = { ...item, imageUrl: newRef };
                    setDraft({ ...draft, gallery: next });
                  }}
                  onRemove={() => {
                    const next = [...draft.gallery];
                    next[idx] = { ...item, imageUrl: '' };
                    setDraft({ ...draft, gallery: next });
                  }}
                />
                <input
                  value={item.title}
                  onChange={(e) => {
                    const next = [...draft.gallery];
                    next[idx] = { ...item, title: e.target.value };
                    setDraft({ ...draft, gallery: next });
                  }}
                  placeholder="Title"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-white"
                />
                <select
                  value={item.category}
                  onChange={(e) => {
                    const next = [...draft.gallery];
                    next[idx] = {
                      ...item,
                      category: e.target.value as GalleryItem['category'],
                    };
                    setDraft({ ...draft, gallery: next });
                  }}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                >
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={item.caption}
                  onChange={(e) => {
                    const next = [...draft.gallery];
                    next[idx] = { ...item, caption: e.target.value };
                    setDraft({ ...draft, gallery: next });
                  }}
                  placeholder="Caption"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => removeGalleryItem(item)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Gallery Card
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Trainer Profiles */}
      {tab === 'trainers' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={addTrainer}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5 text-orange-400" /> Add Trainer Profile
          </button>
          <div className="grid gap-5 md:grid-cols-2">
            {draft.trainers.map((t, idx) => (
              <div
                key={t.id}
                className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-5"
              >
                <ImageUploader
                  label={`Trainer Photo — ${t.name}`}
                  value={t.photoUrl}
                  keyPrefix="trainer"
                  previewClassName="h-48 w-full object-top"
                  onChange={(newRef) => {
                    const next = [...draft.trainers];
                    next[idx] = { ...t, photoUrl: newRef };
                    setDraft({ ...draft, trainers: next });
                  }}
                  onRemove={() => {
                    const next = [...draft.trainers];
                    next[idx] = { ...t, photoUrl: '' };
                    setDraft({ ...draft, trainers: next });
                  }}
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={t.name}
                    onChange={(e) => {
                      const next = [...draft.trainers];
                      next[idx] = { ...t, name: e.target.value };
                      setDraft({ ...draft, trainers: next });
                    }}
                    placeholder="Trainer name"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-white"
                  />
                  <input
                    value={t.role}
                    onChange={(e) => {
                      const next = [...draft.trainers];
                      next[idx] = { ...t, role: e.target.value };
                      setDraft({ ...draft, trainers: next });
                    }}
                    placeholder="Designation"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <input
                  value={t.specialization}
                  onChange={(e) => {
                    const next = [...draft.trainers];
                    next[idx] = { ...t, specialization: e.target.value };
                    setDraft({ ...draft, trainers: next });
                  }}
                  placeholder="Specialization"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-orange-300"
                />
                <textarea
                  rows={2}
                  value={t.bio}
                  onChange={(e) => {
                    const next = [...draft.trainers];
                    next[idx] = { ...t, bio: e.target.value };
                    setDraft({ ...draft, trainers: next });
                  }}
                  placeholder="Bio / description"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => removeTrainer(t)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Trainer
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Facilities */}
      {tab === 'facilities' && (
        <div className="grid gap-5 md:grid-cols-2">
          {draft.facilities.map((fac, idx) => (
            <div
              key={fac.id}
              className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121216] p-5"
            >
              <ImageUploader
                label={`Facility — ${fac.name}`}
                value={fac.imageUrl}
                keyPrefix="facility"
                onChange={(newRef) => {
                  const next = [...draft.facilities];
                  next[idx] = { ...fac, imageUrl: newRef };
                  setDraft({ ...draft, facilities: next });
                }}
                onRemove={() => {
                  const next = [...draft.facilities];
                  next[idx] = { ...fac, imageUrl: '' };
                  setDraft({ ...draft, facilities: next });
                }}
              />
              <input
                value={fac.name}
                onChange={(e) => {
                  const next = [...draft.facilities];
                  next[idx] = { ...fac, name: e.target.value };
                  setDraft({ ...draft, facilities: next });
                }}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-white"
              />
              <textarea
                rows={2}
                value={fac.description}
                onChange={(e) => {
                  const next = [...draft.facilities];
                  next[idx] = { ...fac, description: e.target.value };
                  setDraft({ ...draft, facilities: next });
                }}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
              />
            </div>
          ))}
        </div>
      )}

      {/* 4. Other Website Images (Hero & About) */}
      {tab === 'other' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
            <ImageUploader
              label="Homepage Hero Background Image"
              value={draft.heroImageUrl}
              keyPrefix="hero"
              previewClassName="h-52 w-full"
              onChange={(newRef) => setDraft({ ...draft, heroImageUrl: newRef })}
              onRemove={() => setDraft({ ...draft, heroImageUrl: DEFAULT_HERO_IMAGE })}
            />
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-5">
            <ImageUploader
              label="About Section Featured Image"
              value={draft.aboutImageUrl}
              keyPrefix="about"
              previewClassName="h-52 w-full"
              onChange={(newRef) => setDraft({ ...draft, aboutImageUrl: newRef })}
              onRemove={() => setDraft({ ...draft, aboutImageUrl: DEFAULT_ABOUT_IMAGE })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
