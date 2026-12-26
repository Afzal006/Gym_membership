'use client';

import React from 'react';
import { AlertCircle, Clock, ExternalLink, Loader2, Mail, MapPin, Phone } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { EnquiryForm } from '@/components/forms/EnquiryForm';
import { getSettingValue, usePublicCmsSettings } from '@/lib/usePublicCms';

export default function ContactPage() {
  const { settings, loading, error } = usePublicCmsSettings();
  const contact = getSettingValue(settings, 'contact');
  const timings = getSettingValue(settings, 'timings');

  const address = contact && typeof contact.address === 'string' ? contact.address : null;
  const phone = contact && typeof contact.phone === 'string' ? contact.phone : null;
  const email = contact && typeof contact.email === 'string' ? contact.email : null;
  const mapsUrl = contact && typeof contact.google_maps_url === 'string' ? contact.google_maps_url : null;
  const weekdays = timings && typeof timings.weekdays === 'string' ? timings.weekdays : null;

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
            Location &amp; Enquiries
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Visit or Contact Us
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Submit an enquiry using the validated form on the right and our team will reach out.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121216] p-6">
              {loading ? (
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
                  Loading contact information...
                </div>
              ) : error ? (
                <div role="alert" className="flex items-center gap-2 text-sm text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              ) : !address && !phone && !email && !weekdays ? (
                <p className="text-sm text-zinc-400">
                  Contact information has not been published in CMS settings yet. You can still
                  submit your enquiry using the form.
                </p>
              ) : (
                <>
                  {address && (
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Gym Address</p>
                        <p className="mt-1 text-sm text-zinc-400">{address}</p>
                      </div>
                    </div>
                  )}
                  {phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Phone / WhatsApp</p>
                        <p className="mt-1 text-sm text-zinc-400">{phone}</p>
                      </div>
                    </div>
                  )}
                  {email && (
                    <div className="flex items-start gap-3">
                      <Mail className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Email</p>
                        <p className="mt-1 text-sm text-zinc-400">{email}</p>
                      </div>
                    </div>
                  )}
                  {weekdays && (
                    <div className="flex items-start gap-3">
                      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Opening Hours (Mon–Fri)</p>
                        <p className="mt-1 text-sm text-zinc-400">{weekdays}</p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {mapsUrl && (
              <div className="flex h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950 p-6 text-center">
                <MapPin className="h-8 w-8 text-orange-400" />
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-orange-300 hover:border-orange-500"
                >
                  Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="lg:col-span-3">
            <EnquiryForm />
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
