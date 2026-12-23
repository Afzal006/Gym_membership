'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  Flame,
  MapPin,
  Phone,
  Star,
  Tag,
  Zap,
} from 'lucide-react';
import { FaqAccordion } from '@/components/public/FaqAccordion';
import { SmartImage } from '@/components/public/SmartImage';
import { TrialBookingModal } from '@/components/public/TrialBookingModal';
import { TESTIMONIALS } from '@/data/gym';
import { useSiteContent } from '@/lib/siteContentStore';
import { formatCurrency } from '@/lib/utils';

const PROGRAMMES = [
  {
    title: 'Strength & Hypertrophy',
    subtitle: 'Barbells, power racks & progressive overload',
    image:
      'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=900&h=1100&fit=crop',
    href: '/facilities',
    tag: 'Most Popular',
  },
  {
    title: 'Fat Loss & Conditioning',
    subtitle: 'High-output metabolic circuits & endurance',
    image:
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&h=1100&fit=crop',
    href: '/timings',
    tag: 'Coach Led',
  },
  {
    title: 'Ladies-Only Studio',
    subtitle: 'Private training floor with female coaches',
    image:
      'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=900&h=1100&fit=crop',
    href: '/timings',
    tag: 'Private Zone',
  },
  {
    title: 'Personal Training',
    subtitle: '1-on-1 coaching tailored to your exact goal',
    image:
      'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&h=1100&fit=crop',
    href: '/trainers',
    tag: '5 Coaches',
  },
];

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
  const {
    content,
    heroCtaText,
    heroImageUrl,
    aboutImageUrl,
    hours,
    plans,
    offers,
    trainers,
    facilities,
    gallery,
    faqs,
  } = useSiteContent();
  const [trialModalOpen, setTrialModalOpen] = React.useState(false);
  const activeOffers = offers.filter((o) => o.isActive);
  const featuredFaqs = faqs.slice(0, 6);

  return (
    <>
      {/* 1. FULL-SCREEN HERO SECTION */}
      <section
        id="home"
        className="relative flex min-h-[680px] items-center overflow-hidden bg-surface lg:min-h-[780px]"
      >
        <SmartImage
          src={heroImageUrl}
          alt={`Athlete training inside ${content.brandName}`}
          className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/85 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-surface/40" />
        <div className="pointer-events-none absolute -top-24 right-0 h-[500px] w-[500px] rounded-full bg-primary/15 blur-[140px]" />

        <div className="relative mx-auto w-full max-w-[1280px] px-4 py-20 lg:px-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded border border-primary/40 bg-primary-container/60 px-3.5 py-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-on-primary-container backdrop-blur-md">
              <Zap className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
              {content.city} • 12,000 SQ.FT CLUB
            </div>

            <h1 className="mt-6 font-display text-[44px] font-black uppercase leading-[48px] tracking-[-1px] text-on-surface sm:text-[60px] sm:leading-[64px] lg:text-[72px] lg:leading-[76px] lg:tracking-[-1.5px]">
              {content.heroTitle === 'BUILD YOUR STRONGER SELF' ? (
                <>
                  BUILD YOUR
                  <br />
                  <span className="text-primary">STRONGER</span> SELF.
                </>
              ) : (
                content.heroTitle
              )}
            </h1>

            <p className="mt-6 max-w-xl text-[18px] leading-[28px] text-on-surface-variant">
              {content.heroSubtitle}
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/booking"
                className="cta-glow inline-flex items-center justify-center gap-2 rounded bg-primary px-8 py-4 font-label text-[14px] font-semibold uppercase tracking-wider text-on-primary transition-colors duration-120 hover:bg-primary-hover"
              >
                <Flame className="h-4 w-4 fill-on-primary" aria-hidden="true" />
                {heroCtaText}
              </Link>
              <a
                href="#membership"
                className="inline-flex items-center justify-center gap-2 rounded border border-outline bg-surface-container/60 px-8 py-4 font-label text-[14px] font-semibold uppercase tracking-wider text-on-surface backdrop-blur-md transition-colors duration-120 hover:border-primary hover:bg-surface-container-high"
              >
                Explore Memberships
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <a
          href="#stats"
          className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-on-surface-variant transition-colors hover:text-primary sm:flex"
        >
          <span>Scroll</span>
          <ChevronDown className="h-4 w-4 animate-bounce" aria-hidden="true" />
        </a>
      </section>

      {/* 2. SCROLLING ENERGY MARQUEE */}
      <div className="overflow-hidden border-y border-primary/30 bg-primary py-3.5 text-on-primary">
        <div className="animate-marquee flex items-center gap-10">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="flex items-center gap-10 font-display text-[20px] font-extrabold uppercase tracking-widest"
            >
              <span>{item}</span>
              <span className="h-2 w-2 rounded-full bg-on-primary" aria-hidden="true" />
            </span>
          ))}
        </div>
      </div>

      {/* 3. STATS STRIP */}
      <section id="stats" className="border-b border-outline-variant bg-surface-container-low">
        <div className="mx-auto grid max-w-[1280px] grid-cols-2 divide-y divide-outline-variant px-4 lg:grid-cols-4 lg:divide-x lg:divide-y-0 lg:px-6">
          {content.stats.map((stat) => (
            <div key={stat.label} className="px-4 py-10 text-center lg:py-12">
              <p className="font-display text-[40px] font-black tracking-tight text-on-surface sm:text-[48px]">
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-primary">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. ABOUT SECTION */}
      <section id="about" className="mx-auto max-w-[1280px] px-4 py-20 lg:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-outline-variant">
              <SmartImage
                src={aboutImageUrl}
                alt={`${content.brandName} training floor`}
                className="h-[400px] w-full object-cover sm:h-[460px]"
              />
            </div>
            <button
              type="button"
              onClick={() => setTrialModalOpen(true)}
              className="absolute -right-2 -bottom-5 cursor-pointer rounded-lg border border-outline-variant bg-primary px-6 py-4 text-left text-on-primary shadow-2xl transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-6"
            >
              <p className="font-display text-[32px] font-black leading-none">₹199</p>
              <p className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-wider">
                Book Trial Pass • Adjusted in 7 Days
              </p>
            </button>
          </div>

          <div className="lg:col-span-6 lg:pl-6">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
              About {content.brandName}
            </p>
            <h2 className="mt-3 font-display text-[36px] font-extrabold uppercase leading-[40px] tracking-[-0.5px] text-on-surface sm:text-[48px] sm:leading-[52px]">
              NO GIMMICKS.
              <br />
              JUST <span className="text-primary">REAL</span> RESULTS.
            </h2>
            <p className="mt-5 text-[16px] leading-[26px] text-on-surface-variant">
              {content.introText}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                'Heavy Olympic Lifting Racks',
                'Dedicated Ladies-Only Studio',
                'English & Tamil Coaches',
                'Transparent GST Pricing',
              ].map((perk) => (
                <div
                  key={perk}
                  className="flex items-center gap-3 font-title text-[15px] font-semibold text-on-surface"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary-container text-primary">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {perk}
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/facilities"
                className="inline-flex items-center gap-2 rounded bg-secondary px-6 py-3 font-label text-[13px] font-semibold uppercase tracking-wider text-on-secondary transition-colors hover:bg-primary hover:text-on-primary"
              >
                Tour Facilities <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/timings"
                className="inline-flex items-center gap-2 rounded border border-outline-variant bg-surface-container px-6 py-3 font-label text-[13px] font-semibold uppercase tracking-wider text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                View Batch Timings
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. POPULAR TRAINING PROGRAMMES */}
      <section className="border-y border-outline-variant bg-surface-container-low py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
                Train Your Way
              </p>
              <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
                Popular Programmes
              </h2>
            </div>
            <Link
              href="/timings"
              className="inline-flex items-center gap-1.5 font-label text-[13px] font-semibold uppercase tracking-wider text-primary hover:text-primary-hover"
            >
              See full schedule <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROGRAMMES.map((prog) => (
              <Link
                key={prog.title}
                href={prog.href}
                className="group relative flex h-[360px] flex-col justify-end overflow-hidden rounded-xl border border-outline-variant p-6 transition-colors hover:border-primary/60"
              >
                <img
                  src={prog.image}
                  alt={prog.title}
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/50 to-transparent" />
                <div className="relative z-10">
                  <span className="inline-block rounded bg-primary px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-on-primary">
                    {prog.tag}
                  </span>
                  <h3 className="mt-3 font-display text-[24px] font-extrabold uppercase leading-tight text-on-surface">
                    {prog.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] text-on-surface-variant">{prog.subtitle}</p>
                  <span className="mt-4 inline-flex items-center gap-1 font-label text-[12px] font-semibold uppercase tracking-wider text-primary transition group-hover:translate-x-1">
                    Explore <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. MEMBERSHIP PLANS */}
      <section id="membership" className="relative overflow-hidden py-20 lg:py-24">
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-[480px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[140px]" />
        <div className="relative mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
              Memberships • Sample Demo Pricing
            </p>
            <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
              Choose Your Level
            </h2>
            <p className="mt-3 text-[15px] text-on-surface-variant">
              Three straightforward GST-inclusive plans. Sample prices shown for frontend demonstration.
            </p>
          </div>

          <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-xl p-8 transition-all duration-200 hover:-translate-y-1 ${
                  plan.popular
                    ? 'border-2 border-primary bg-surface-container-high shadow-2xl shadow-primary/15'
                    : 'border border-outline-variant bg-surface-container hover:border-outline'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-6 rounded bg-primary px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-on-primary">
                    Most Popular
                  </span>
                )}
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[26px] font-extrabold uppercase text-on-surface">
                    {plan.name}
                  </h3>
                  <span className="rounded border border-outline-variant bg-surface-container-highest px-2.5 py-1 font-mono text-[12px] font-medium text-on-surface">
                    {plan.durationLabel}
                  </span>
                </div>

                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-display text-[48px] font-black leading-none text-on-surface">
                    {formatCurrency(plan.totalPrice)}
                  </span>
                  <span className="font-mono text-[12px] uppercase tracking-wider text-on-surface-variant">
                    incl. {plan.gstPercent}% GST
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[12px] text-primary">
                  Base {formatCurrency(plan.basePrice)} + GST {formatCurrency(plan.gstAmount)} (Demo)
                </p>

                <ul className="mt-7 flex-1 space-y-3 text-[14px] text-on-surface">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/contact"
                  className={`mt-8 inline-flex items-center justify-center gap-2 rounded px-6 py-3 font-label text-[14px] font-semibold uppercase tracking-wider transition-colors ${
                    plan.popular
                      ? 'bg-primary text-on-primary hover:bg-primary-hover'
                      : 'bg-secondary text-on-secondary hover:bg-primary hover:text-on-primary'
                  }`}
                >
                  Choose Plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. TRAINER SHOWCASE */}
      <section
        id="trainers"
        className="border-y border-outline-variant bg-surface-container-low py-20 lg:py-24"
      >
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
                Elite Coaching Team
              </p>
              <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
                Meet The Trainers
              </h2>
            </div>
            <Link
              href="/trainers"
              className="inline-flex items-center gap-1.5 font-label text-[13px] font-semibold uppercase tracking-wider text-primary hover:text-primary-hover"
            >
              All {trainers.length} coaches <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {trainers.slice(0, 3).map((trainer) => (
              <Link
                key={trainer.id}
                href="/trainers"
                className="group relative h-[420px] overflow-hidden rounded-xl border border-outline-variant transition-colors hover:border-primary/60"
              >
                <SmartImage
                  src={trainer.photoUrl}
                  alt={trainer.name}
                  className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
                <div className="absolute right-0 bottom-0 left-0 p-6">
                  <span className="inline-block rounded bg-surface-container-high/90 px-2.5 py-1 font-mono text-[11px] font-medium text-success backdrop-blur-md">
                    {trainer.experienceLabel}
                  </span>
                  <h3 className="mt-2.5 font-display text-[28px] font-extrabold uppercase leading-tight text-on-surface">
                    {trainer.name}
                  </h3>
                  <p className="text-[14px] font-semibold text-primary">{trainer.specialization}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FACILITIES SHOWCASE */}
      <section id="facilities" className="mx-auto max-w-[1280px] px-4 py-20 lg:px-6 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
              Built For Performance
            </p>
            <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
              Facilities &amp; Zones
            </h2>
          </div>
          <Link
            href="/facilities"
            className="inline-flex items-center gap-1.5 font-label text-[13px] font-semibold uppercase tracking-wider text-primary hover:text-primary-hover"
          >
            All facilities <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-12">
          {facilities.slice(0, 3).map((fac, idx) => (
            <div
              key={fac.id}
              className={`group relative overflow-hidden rounded-xl border border-outline-variant ${
                idx === 0 ? 'h-[340px] md:col-span-7' : 'h-[340px] md:col-span-5'
              } ${idx === 2 ? 'md:col-span-12 md:h-[280px]' : ''}`}
            >
              <SmartImage
                src={fac.imageUrl}
                alt={fac.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface/95 via-surface/35 to-transparent" />
              <div className="absolute bottom-0 left-0 p-6 sm:p-8">
                <span className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-primary">
                  {fac.category}
                </span>
                <h3 className="mt-1 font-display text-[28px] font-extrabold uppercase text-on-surface">
                  {fac.name}
                </h3>
                <p className="mt-1 max-w-xl text-[14px] text-on-surface-variant">
                  {fac.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9. GALLERY PREVIEW */}
      <section
        id="gallery"
        className="border-y border-outline-variant bg-surface-container-low py-20 lg:py-24"
      >
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
                Inside The Club
              </p>
              <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
                {content.brandName} Gallery
              </h2>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 font-label text-[13px] font-semibold uppercase tracking-wider text-primary hover:text-primary-hover"
            >
              Full gallery <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="group relative h-[240px] overflow-hidden rounded-xl border border-outline-variant"
              >
                <SmartImage
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 p-4">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
                    {item.category}
                  </span>
                  <p className="font-title text-[16px] font-semibold text-on-surface">
                    {item.title}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. SPECIAL OFFERS BANNER */}
      <section id="offers" className="bg-primary py-16 text-on-primary">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.2em] text-on-primary/80">
                Active Promotions
              </p>
              <h2 className="mt-1 font-display text-[36px] font-black uppercase leading-none sm:text-[48px]">
                Special Membership Offers
              </h2>
            </div>
            <Link
              href="/offers"
              className="rounded bg-surface px-6 py-3 font-label text-[13px] font-semibold uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-high"
            >
              View Terms &amp; All Offers
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {activeOffers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-xl border border-outline-variant bg-surface p-6 text-on-surface shadow-xl"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-success/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-success">
                      <Tag className="h-3 w-3" aria-hidden="true" /> Active
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-primary">
                      {offer.code}
                    </span>
                  </div>
                  <p className="mt-4 font-display text-[28px] font-extrabold uppercase text-primary">
                    {offer.discountLabel}
                  </p>
                  <h3 className="mt-1 font-title text-[18px] font-semibold text-on-surface">
                    {offer.title}
                  </h3>
                  <p className="mt-2 text-[13px] text-on-surface-variant">{offer.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. TESTIMONIALS */}
      <section className="mx-auto max-w-[1280px] px-4 py-20 lg:px-6 lg:py-24">
        <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
          Member Voices
        </p>
        <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase tracking-[-0.5px] text-on-surface sm:text-[48px]">
          Real Members. Real Progress.
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-xl border border-outline-variant bg-surface-container p-7 transition-colors hover:border-primary/50"
            >
              <div>
                <div className="flex gap-1 text-primary" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-primary" aria-hidden="true" />
                  ))}
                </div>
                <p className="mt-5 text-[15px] leading-[24px] text-on-surface">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>
              <div className="mt-6 border-t border-outline-variant pt-4">
                <p className="font-title text-[16px] font-semibold text-on-surface">{t.name}</p>
                <p className="font-mono text-[12px] text-primary">
                  {t.goal} • {t.memberSince}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 12. QUICK ANSWERS (FAQ ACCORDION) */}
      <section className="border-y border-outline-variant bg-surface-container-low py-20">
        <div className="mx-auto max-w-4xl px-4 lg:px-6">
          <div className="mb-10 text-center">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.2em] text-primary">
              Got Questions?
            </p>
            <h2 className="mt-2 font-display text-[36px] font-extrabold uppercase text-on-surface sm:text-[44px]">
              Quick Answers
            </h2>
          </div>
          <FaqAccordion items={featuredFaqs} />
        </div>
      </section>

      {/* 13. FINAL CTA & CONTACT */}
      <section id="contact" className="relative overflow-hidden py-24">
        <img
          src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1600&h=800&fit=crop"
          alt={`Start your trial at ${content.brandName}`}
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/85 to-surface/65" />

        <div className="relative mx-auto max-w-4xl px-4 text-center lg:px-6">
          <h2 className="font-display text-[44px] font-black uppercase leading-[48px] tracking-[-1px] text-on-surface sm:text-[64px] sm:leading-[68px]">
            YOUR FIRST SESSION
            <br />
            IS <span className="text-primary">₹199.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-[26px] text-on-surface-variant">
            Step onto the floor, meet our coaches, and feel the energy. Join within 7 days and we
            adjust the entire ₹199 trial fee against your membership.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => setTrialModalOpen(true)}
              className="cta-glow inline-flex cursor-pointer items-center justify-center gap-2 rounded bg-primary px-8 py-4 font-label text-[14px] font-semibold uppercase tracking-wider text-on-primary transition-colors hover:bg-primary-hover"
            >
              <Flame className="h-4 w-4 fill-on-primary" aria-hidden="true" />
              Book ₹199 Trial
            </button>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 rounded border border-outline bg-surface-container/70 px-8 py-4 font-label text-[14px] font-semibold uppercase tracking-wider text-on-surface backdrop-blur-md transition-colors hover:border-primary"
            >
              Contact &amp; Location
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 font-mono text-[12px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" aria-hidden="true" /> {content.address}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-primary" aria-hidden="true" /> {content.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" /> Mon–Fri {hours.weekdays}
            </span>
          </div>
        </div>
      </section>
      <TrialBookingModal open={trialModalOpen} onClose={() => setTrialModalOpen(false)} />
    </>
  );
}
