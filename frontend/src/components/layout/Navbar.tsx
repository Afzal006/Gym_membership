'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Zap, LogIn } from 'lucide-react';
import { getSettingValue, usePublicCmsSettings } from '@/lib/usePublicCms';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/#home', section: 'home', label: 'Home' },
  { href: '/#about', section: 'about', label: 'About' },
  { href: '/#membership', section: 'membership', label: 'Membership' },
  { href: '/#trainers', section: 'trainers', label: 'Trainers' },
  { href: '/#facilities', section: 'facilities', label: 'Facilities' },
  { href: '/#gallery', section: 'gallery', label: 'Gallery' },
  { href: '/#offers', section: 'offers', label: 'Offers' },
  { href: '/#contact', section: 'contact', label: 'Contact' },
];

export function Navbar() {
  const pathname = usePathname();
  const { settings } = usePublicCmsSettings();
  const brand = getSettingValue(settings, 'brand');
  const brandName =
    brand && typeof brand.name === 'string' && brand.name.trim()
      ? brand.name
      : 'FITZONE';

  const [open, setOpen] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState('home');

  React.useEffect(() => {
    if (pathname !== '/') return;
    const handleScroll = () => {
      const scrollPos = window.scrollY + 140;
      let current = 'home';
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.section);
        if (el && el.offsetTop <= scrollPos) {
          current = link.section;
        }
      }
      setActiveSection(current);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  const getHref = (link: (typeof NAV_LINKS)[number]) =>
    pathname === '/' ? `#${link.section}` : link.href;

  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between gap-4 px-4 lg:px-6">
        <Link
          href={pathname === '/' ? '#home' : '/'}
          className="flex shrink-0 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-on-primary">
            <Zap className="h-5 w-5 fill-on-primary" aria-hidden="true" />
          </span>
          <span className="font-display text-[22px] font-bold uppercase leading-[28px] tracking-tight text-on-surface">
            {brandName}
          </span>
        </Link>

        <nav aria-label="Primary Navigation" className="hidden items-center gap-6 xl:flex">
          {NAV_LINKS.map((link) => {
            const isActive =
              (pathname === '/' && activeSection === link.section) ||
              (pathname === '/plans' && link.section === 'membership') ||
              pathname === `/${link.section}`;
            return (
              <Link
                key={link.section}
                href={getHref(link)}
                className={cn(
                  'font-label text-[14px] font-semibold leading-[20px] tracking-[0.4px] transition-colors duration-120 ease-out',
                  isActive
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/login"
            className="hidden items-center gap-1.5 rounded border border-outline-variant bg-surface-container px-3.5 py-2 font-label text-[13px] font-semibold uppercase tracking-wider text-on-surface-variant transition-colors duration-120 ease-out hover:border-outline hover:bg-surface-container-high hover:text-on-surface sm:inline-flex"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Portal
          </Link>
          <Link
            href={pathname === '/' ? '#membership' : '/booking'}
            className="inline-flex items-center justify-center gap-2 rounded bg-primary px-6 py-2 font-label text-[14px] font-semibold uppercase leading-[20px] tracking-wider text-on-primary transition-colors duration-120 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            JOIN NOW
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={open}
            className="inline-flex h-10 w-10 items-center justify-center rounded bg-surface-container text-on-surface transition-colors duration-120 ease-out hover:bg-surface-container-high xl:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-outline-variant bg-surface-container px-4 py-4 xl:hidden">
          <nav aria-label="Mobile Navigation" className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === '/' && activeSection === link.section;
              return (
                <Link
                  key={link.section}
                  href={getHref(link)}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'rounded px-2 py-1.5 font-label text-[14px] font-semibold tracking-[0.4px] transition-colors',
                    isActive
                      ? 'bg-primary-container text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-outline-variant pt-3 sm:flex-row">
            <Link
              href="/booking"
              onClick={() => setOpen(false)}
              className="inline-flex flex-1 items-center justify-center rounded bg-primary px-4 py-2.5 font-label text-[13px] font-semibold uppercase tracking-wider text-on-primary"
            >
              Book ₹199 Trial Pass
            </Link>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-outline-variant bg-surface-container-high px-4 py-2.5 font-label text-[13px] font-semibold uppercase tracking-wider text-on-surface"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Staff / Owner Login
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
