'use client';

import React from 'react';
import Link from 'next/link';
import { Zap, Mail, MapPin, Phone } from 'lucide-react';
import { getContentSection, getSettingValue, usePublicCmsSettings } from '@/lib/usePublicCms';

export function Footer() {
  const { settings, content, loading, error } = usePublicCmsSettings();
  const brand = getSettingValue(settings, 'brand');
  const contact = getSettingValue(settings, 'contact');
  const hero = getContentSection(content, 'hero');

  const brandName =
    brand && typeof brand.name === 'string' && brand.name.trim() ? brand.name : 'FITZONE';
  const tagline =
    (hero && typeof hero.subtitle === 'string' && hero.subtitle) ||
    (brand && typeof brand.tagline === 'string' && brand.tagline) ||
    '';

  const address = contact && typeof contact.address === 'string' ? contact.address : null;
  const phone = contact && typeof contact.phone === 'string' ? contact.phone : null;
  const email = contact && typeof contact.email === 'string' ? contact.email : null;

  return (
    <footer className="border-t border-outline-variant bg-surface-container-low text-on-surface-variant">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 lg:grid-cols-4 lg:px-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-on-primary">
              <Zap className="h-5 w-5 fill-on-primary" aria-hidden="true" />
            </span>
            <span className="font-display text-[22px] font-bold uppercase tracking-tight text-on-surface">
              {brandName}
            </span>
          </div>
          {tagline && (
            <p className="text-[15px] leading-relaxed text-on-surface-variant">{tagline}</p>
          )}
        </div>

        <div>
          <h3 className="mb-3 font-label text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface">
            Explore
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li><Link href="/plans" className="transition-colors hover:text-primary">Membership Plans</Link></li>
            <li><Link href="/timings" className="transition-colors hover:text-primary">Timings &amp; Batches</Link></li>
            <li><Link href="/trainers" className="transition-colors hover:text-primary">Our Trainers</Link></li>
            <li><Link href="/facilities" className="transition-colors hover:text-primary">Facilities</Link></li>
            <li><Link href="/gallery" className="transition-colors hover:text-primary">Photo Gallery</Link></li>
            <li><Link href="/offers" className="transition-colors hover:text-primary">Active Offers</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 font-label text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface">
            Actions &amp; Portals
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li><Link href="/booking" className="transition-colors hover:text-primary">Book ₹199 Trial Pass</Link></li>
            <li><Link href="/contact" className="transition-colors hover:text-primary">Submit an Enquiry</Link></li>
            <li><Link href="/login" className="transition-colors hover:text-primary">Front-Desk Staff Login</Link></li>
            <li><Link href="/login" className="transition-colors hover:text-primary">Owner Admin Login</Link></li>
          </ul>
        </div>

        <div className="space-y-3 text-[14px]">
          <h3 className="mb-3 font-label text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface">
            Contact
          </h3>
          {loading ? (
            <p className="text-xs text-zinc-500">Loading contact details...</p>
          ) : error ? (
            <p className="text-xs text-red-400">Contact details unavailable right now.</p>
          ) : !address && !phone && !email ? (
            <p className="text-xs text-zinc-500">Contact details have not been published yet.</p>
          ) : (
            <>
              {address && (
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{address}</span>
                </p>
              )}
              {phone && (
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{phone}</span>
                </p>
              )}
              {email && (
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{email}</span>
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <div className="border-t border-outline-variant py-5 text-center font-mono text-[12px] text-on-surface-variant">
        © {new Date().getFullYear()} {brandName}. Build Your Stronger Self.
      </div>
    </footer>
  );
}
