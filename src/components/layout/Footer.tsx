import Link from 'next/link';
import { Zap, Mail, MapPin, Phone } from 'lucide-react';
import { GYM_CONTENT } from '@/data/gym';

export function Footer() {
  return (
    <footer className="border-t border-outline-variant bg-surface-container-low text-on-surface-variant">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 lg:grid-cols-4 lg:px-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-on-primary">
              <Zap className="h-5 w-5 fill-on-primary" aria-hidden="true" />
            </span>
            <span className="font-display text-[22px] font-bold uppercase tracking-tight text-on-surface">
              {GYM_CONTENT.brandName}
            </span>
          </div>
          <p className="text-[15px] leading-relaxed text-on-surface-variant">
            {GYM_CONTENT.tagline} {GYM_CONTENT.heroSubtitle}
          </p>
          <p className="inline-block rounded border border-primary/30 bg-primary-container/60 px-2.5 py-1 font-mono text-[12px] font-medium text-on-primary-container">
            Frontend Showcase • Mock Data Only
          </p>
        </div>

        <div>
          <h3 className="mb-3 font-label text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface">
            Explore
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li><Link href="/plans" className="transition-colors hover:text-primary">Membership Plans</Link></li>
            <li><Link href="/timings" className="transition-colors hover:text-primary">Timings &amp; Batches</Link></li>
            <li><Link href="/trainers" className="transition-colors hover:text-primary">Our 5 Trainers</Link></li>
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
            Contact (Demo)
          </h3>
          <p className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{GYM_CONTENT.address}</span>
          </p>
          <p className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{GYM_CONTENT.phone}</span>
          </p>
          <p className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{GYM_CONTENT.email}</span>
          </p>
        </div>
      </div>

      <div className="border-t border-outline-variant py-5 text-center font-mono text-[12px] text-on-surface-variant">
        © {new Date().getFullYear()} {GYM_CONTENT.brandName}. Build Your Stronger Self.
      </div>
    </footer>
  );
}
