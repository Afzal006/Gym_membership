'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Loader2,
  MapPin,
  Phone,
  Tag,
  User,
} from 'lucide-react';
import { FaqAccordion } from '@/components/public/FaqAccordion';
import { getContentSection, getSettingValue, usePublicCms } from '@/lib/usePublicCms';

const MARQUEE_ITEMS = [
  'STRENGTH TRAINING',
  'FAT LOSS CIRCUITS',
  'LADIES-ONLY BATCHES',
  'OLYMPIC LIFTING',
  'FUNCTIONAL TURF',
  'PERSONAL COACHING',
  '₹199 TRIAL PASS',
  'AI ASSISTANT 24/7',
];

export function HomeContent() {
  const { loading, error, content, plans, offers, trainers, facilities, gallery, faqs, settings } =
    usePublicCms();

  const hero = getContentSection(content, 'hero');
  const about = getContentSection(content, 'about');
  const brand = getSettingValue(settings, 'brand');
  const contact = getSettingValue(settings, 'contact');
  const timings = getSettingValue(settings, 'timings');

  const brandName =
    (brand && typeof brand.name === 'string' && brand.name.trim()) || 'FITZONE';
  const heroTitle =
    (hero && typeof hero.headline === 'string' && hero.headline.trim()) ||
    'Build Your Stronger Self';
  const heroSubtitle =
    (hero && typeof hero.subtitle === 'string' && hero.subtitle.trim()) || '';
  const heroCta =
    (hero && typeof hero.cta_text === 'string' && hero.cta_text.trim()) || 'Book ₹199 Trial';
  const heroImageUrl =
    hero && typeof hero.image_url === 'string' && hero.image_url.trim()
      ? hero.image_url
      : null;

  const aboutSummary =
    (about && typeof about.summary === 'string' && about.summary.trim()) || '';
  const aboutImageUrl =
    about && typeof about.image_url === 'string' && about.image_url.trim()
      ? about.image_url
      : null;

  const address = contact && typeof contact.address === 'string' ? contact.address : null;
  const phone = contact && typeof contact.phone === 'string' ? contact.phone : null;
  const weekdays = timings && typeof timings.weekdays === 'string' ? timings.weekdays : null;

  const mappedFaqs = faqs.slice(0, 6).map((f) => ({
    id: f.id,
    question: f.question,
    answer: f.answer,
    category: 'Membership' as const,
    sourcePage: '/contact',
  }));

  return (
    <>
      {error && (
        <div
          role="alert"
          className="border-b border-red-500/30 bg-red-500/10 px-4 py-2.5 text-center text-xs text-red-200"
        >
          <AlertCircle className="mr-1.5 inline h-3.5 w-3.5" />
          Unable to load published gym content: {error}
        </div>
      )}

      {/* Hero Section */}
      <section
        id="home"
        className="relative flex min-h-[580px] items-center overflow-hidden bg-surface"
      >
        {heroImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={heroImageUrl}
            alt={`${brandName} gym`}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#171719] via-[#0B0B0D] to-[#261207]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/50 to-transparent" />

        <div className="relative mx-auto max-w-[1280px] px-4 py-20 lg:px-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary-container/60 px-3.5 py-1 font-mono text-xs uppercase tracking-widest text-on-primary-container">
            <Flame className="h-3.5 w-3.5 text-primary" /> {brandName}
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-black uppercase leading-tight tracking-tight text-on-surface sm:text-6xl">
            {heroTitle}
          </h1>
          {heroSubtitle && (
            <p className="mt-4 max-w-2xl text-base text-on-surface-variant sm:text-lg">
              {heroSubtitle}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/booking"
              className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-label text-sm font-bold uppercase tracking-wider text-on-primary transition hover:bg-primary-hover"
            >
              {heroCta} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded border border-outline-variant bg-surface-container px-6 py-3 font-label text-sm font-semibold uppercase tracking-wider text-on-surface transition hover:border-primary/60"
            >
              Send Enquiry
            </Link>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="overflow-hidden border-y border-outline-variant bg-primary py-2.5 text-on-primary">
        <div className="flex w-max animate-marquee gap-8 whitespace-nowrap font-display text-xs font-black uppercase tracking-widest">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx}>{item} •</span>
          ))}
        </div>
      </div>

      {/* About Section */}
      <section id="about" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-primary">About {brandName}</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold uppercase text-on-surface">
              Built For Real Strength
            </h2>
            {loading ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading...
              </p>
            ) : aboutSummary ? (
              <p className="mt-4 text-base leading-relaxed text-on-surface-variant">{aboutSummary}</p>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">
                Published About content will appear here once added in the Owner CMS.
              </p>
            )}
          </div>
          <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container">
            {aboutImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={aboutImageUrl} alt={`Inside ${brandName}`} className="h-72 w-full object-cover" />
            ) : (
              <div className="flex h-72 items-center justify-center text-zinc-600">
                <Dumbbell className="h-14 w-14" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Membership Plans */}
      <section id="membership" className="border-t border-outline-variant bg-surface-container-low py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-primary">Membership Plans</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold uppercase text-on-surface">
                Choose Your Plan
              </h2>
            </div>
            <Link href="/plans" className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
              View All Plans →
            </Link>
          </div>
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading plans...
            </p>
          ) : plans.length === 0 ? (
            <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
              No active membership plans are published yet.
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {plans.map((p) => (
                <div key={p.id} className="flex flex-col rounded-2xl border border-outline-variant bg-surface-container p-6">
                  <h3 className="font-display text-xl font-bold text-on-surface">{p.name}</h3>
                  <p className="text-xs text-on-surface-variant">{p.duration_months} month(s)</p>
                  <p className="mt-3 font-display text-3xl font-extrabold text-primary">
                    ₹{Number(p.price).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-zinc-500">GST-inclusive</p>
                  <ul className="mt-4 flex-1 space-y-1.5 text-xs text-on-surface-variant">
                    {(p.includes_json || []).map((inc, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> {String(inc)}
                      </li>
                    ))}
                  </ul>
                  <Link href="/booking" className="mt-5 rounded bg-primary py-2 text-center text-xs font-bold uppercase text-on-primary hover:bg-primary-hover">
                    Book ₹199 Trial
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Trainers */}
      <section id="trainers" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-extrabold uppercase text-on-surface">Our Trainers</h2>
          <Link href="/trainers" className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
            All Trainers →
          </Link>
        </div>
        {trainers.length === 0 ? (
          <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
            {loading ? 'Loading trainers...' : 'No trainer profiles are published yet.'}
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {trainers.map((t) => (
              <div key={t.id} className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container">
                {t.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.image_url} alt={t.full_name} className="h-52 w-full object-cover" />
                ) : (
                  <div className="flex h-52 items-center justify-center bg-zinc-950 text-zinc-600">
                    <User className="h-12 w-12" />
                  </div>
                )}
                <div className="p-4">
                  <h3 className="font-display text-lg font-bold text-on-surface">{t.full_name}</h3>
                  <p className="text-xs font-semibold text-primary">{t.designation}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Facilities */}
      <section id="facilities" className="border-t border-outline-variant bg-surface-container-low py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-extrabold uppercase text-on-surface">Facilities</h2>
            <Link href="/facilities" className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
              Explore All →
            </Link>
          </div>
          {facilities.length === 0 ? (
            <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
              {loading ? 'Loading facilities...' : 'No facilities are published yet.'}
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {facilities.map((fac) => (
                <div key={fac.id} className="rounded-2xl border border-outline-variant bg-surface-container p-5">
                  <h3 className="font-display text-lg font-bold text-on-surface">{fac.name}</h3>
                  {fac.description && <p className="mt-2 text-sm text-on-surface-variant">{fac.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Gallery */}
      <section id="gallery" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-extrabold uppercase text-on-surface">Gallery</h2>
          <Link href="/gallery" className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
            View Gallery →
          </Link>
        </div>
        {gallery.length === 0 ? (
          <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
            {loading ? 'Loading gallery...' : 'No gallery images are published yet.'}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.slice(0, 6).map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.id}
                src={img.image_url}
                alt={img.caption || `${brandName} gallery`}
                className="h-56 w-full rounded-xl border border-outline-variant object-cover"
              />
            ))}
          </div>
        )}
      </section>

      {/* Offers */}
      <section id="offers" className="border-t border-outline-variant bg-surface-container-low py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-extrabold uppercase text-on-surface">Active Offers</h2>
            <Link href="/offers" className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
              All Offers →
            </Link>
          </div>
          {offers.length === 0 ? (
            <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
              {loading ? 'Loading offers...' : 'No active offers right now.'}
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {offers.map((o) => (
                <div key={o.id} className="rounded-2xl border border-outline-variant bg-surface-container p-5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
                    <Tag className="h-3.5 w-3.5" /> {o.discount}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-on-surface">{o.title}</h3>
                  {o.description && <p className="mt-1.5 text-sm text-on-surface-variant">{o.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Answers (FAQs) */}
      <section id="contact" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-6">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-primary">Quick Answers</p>
            <h2 className="mt-1 font-display text-3xl font-extrabold uppercase text-on-surface">
              Frequently Asked Questions
            </h2>
            <div className="mt-6">
              {mappedFaqs.length > 0 ? (
                <FaqAccordion items={mappedFaqs} />
              ) : (
                <p className="rounded-xl border border-outline-variant bg-surface-container p-6 text-sm text-zinc-400">
                  {loading ? 'Loading FAQs...' : 'No FAQs have been published yet.'}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container p-6">
            <h3 className="font-display text-xl font-bold text-on-surface">Visit {brandName}</h3>
            {address && (
              <p className="flex items-start gap-2.5 text-sm text-on-surface-variant">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {address}
              </p>
            )}
            {phone && (
              <p className="flex items-center gap-2.5 text-sm text-on-surface-variant">
                <Phone className="h-4 w-4 shrink-0 text-primary" /> {phone}
              </p>
            )}
            {weekdays && (
              <p className="flex items-center gap-2.5 text-sm text-on-surface-variant">
                <Clock className="h-4 w-4 shrink-0 text-primary" /> Mon–Fri: {weekdays}
              </p>
            )}
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-on-primary hover:bg-primary-hover"
            >
              Contact / Enquire <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
