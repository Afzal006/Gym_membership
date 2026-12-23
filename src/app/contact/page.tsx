import { Mail, MapPin, Phone, Clock, ExternalLink } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { EnquiryForm } from '@/components/forms/EnquiryForm';
import { GYM_CONTENT } from '@/data/gym';

export default function ContactPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
            Location & Enquiries
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Visit or Contact Us
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Fictional demo contact information. Submit an enquiry using the validated form on the
            right.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Gym Address (Demo)</p>
                  <p className="mt-1 text-sm text-zinc-400">{GYM_CONTENT.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Phone / WhatsApp</p>
                  <p className="mt-1 text-sm text-zinc-400">{GYM_CONTENT.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Email</p>
                  <p className="mt-1 text-sm text-zinc-400">{GYM_CONTENT.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Reception Hours</p>
                  <p className="mt-1 text-sm text-zinc-400">Mon–Sat: 6:00 AM – 9:30 PM</p>
                </div>
              </div>
            </div>

            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950 p-6 text-center">
              <MapPin className="h-8 w-8 text-orange-400" />
              <p className="mt-3 text-sm font-semibold text-white">Interactive Map Placeholder</p>
              <p className="mt-1 text-xs text-zinc-500">
                Guindy Industrial Estate, Chennai (Demo Location)
              </p>
              <a
                href={GYM_CONTENT.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-orange-300 hover:border-orange-500"
              >
                Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-3">
            <EnquiryForm />
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
