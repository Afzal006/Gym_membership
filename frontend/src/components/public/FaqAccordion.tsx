'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ } from '@/types';
import { cn } from '@/lib/utils';

const FALLBACK_ANSWER =
  'We do not have a published answer for this question yet. Please contact the FITZONE front desk via our Contact page or call our club directly for assistance.';

export function FaqAccordion({ items }: { items: FAQ[] }) {
  const [openId, setOpenId] = React.useState<string | null>(null);

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="divide-y divide-outline-variant border-y border-outline-variant">
      {items.map((faq) => {
        const isOpen = openId === faq.id;
        const panelId = `faq-panel-${faq.id}`;
        const buttonId = `faq-btn-${faq.id}`;
        const answerText = faq.answer?.trim() ? faq.answer : FALLBACK_ANSWER;

        return (
          <div key={faq.id} className="group">
            <button
              id={buttonId}
              type="button"
              onClick={() => handleToggle(faq.id)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="font-title text-[16px] font-semibold text-on-surface transition-colors group-hover:text-primary sm:text-[18px]">
                {faq.question}
              </span>
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded border border-outline-variant text-primary transition-transform duration-300 ease-out',
                  isOpen && 'rotate-180 border-primary bg-primary-container/60'
                )}
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={cn(
                'overflow-hidden transition-all duration-300 ease-out',
                isOpen ? 'max-h-[420px] pb-5 opacity-100' : 'max-h-0 opacity-0'
              )}
            >
              <p className="max-w-3xl text-[15px] leading-[24px] text-on-surface-variant">
                {answerText}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
