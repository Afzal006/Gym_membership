'use client';

import React from 'react';
import {
  CmsFacility,
  CmsFaq,
  CmsGalleryImage,
  CmsGymSetting,
  CmsOffer,
  CmsPlan,
  CmsTrainer,
  CmsWebsiteContent,
  publicCmsApi,
} from '@/lib/cmsApi';

export interface PublicCmsState {
  loading: boolean;
  error: string;
  content: CmsWebsiteContent[];
  plans: CmsPlan[];
  offers: CmsOffer[];
  trainers: CmsTrainer[];
  facilities: CmsFacility[];
  gallery: CmsGalleryImage[];
  faqs: CmsFaq[];
  settings: CmsGymSetting[];
}

export function getSettingValue(
  settings: CmsGymSetting[],
  key: string
): Record<string, unknown> | null {
  return settings.find((s) => s.setting_key === key)?.setting_value || null;
}

export function getContentSection(
  content: CmsWebsiteContent[],
  sectionKey: string
): Record<string, unknown> | null {
  return content.find((c) => c.section_key === sectionKey)?.content_json || null;
}

export function usePublicCmsSettings() {
  const [settings, setSettings] = React.useState<CmsGymSetting[]>([]);
  const [content, setContent] = React.useState<CmsWebsiteContent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [s, c] = await Promise.all([
          publicCmsApi.getSettings(),
          publicCmsApi.getContent(),
        ]);
        if (!active) return;
        setSettings(s);
        setContent(c);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load gym settings.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return { settings, content, loading, error };
}

export function usePublicCms(): PublicCmsState {
  const [state, setState] = React.useState<PublicCmsState>({
    loading: true,
    error: '',
    content: [],
    plans: [],
    offers: [],
    trainers: [],
    facilities: [],
    gallery: [],
    faqs: [],
    settings: [],
  });

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [content, plans, offers, trainers, facilities, gallery, faqs, settings] =
          await Promise.all([
            publicCmsApi.getContent(),
            publicCmsApi.getPlans(),
            publicCmsApi.getOffers(),
            publicCmsApi.getTrainers(),
            publicCmsApi.getFacilities(),
            publicCmsApi.getGallery(),
            publicCmsApi.getFaqs(),
            publicCmsApi.getSettings(),
          ]);
        if (!active) return;
        setState({
          loading: false,
          error: '',
          content,
          plans,
          offers,
          trainers,
          facilities,
          gallery,
          faqs,
          settings,
        });
      } catch (err) {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Unable to load published website content.',
        }));
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return state;
}
