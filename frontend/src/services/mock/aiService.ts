import { ChatMessage, ExtractedEnquiryInfo, FAQ, MembershipPlan, Offer, Trainer, WebsiteContent } from '@/types';
import { FAQS } from '@/data/faqs';
import { GYM_CONTENT, MEMBERSHIP_PLANS, OFFERS, TIMINGS, TRAINERS } from '@/data/gym';
import { formatCurrency } from '@/lib/utils';

export interface ChatbotContextData {
  content: WebsiteContent;
  hours?: { weekdays: string; saturday: string; sunday: string };
  plans: MembershipPlan[];
  offers: Offer[];
  trainers: Trainer[];
  faqs: FAQ[];
}

export interface ChatbotReply {
  text: string;
  language: 'English' | 'Tamil' | 'Mixed Tamil-English';
  sourcePage?: string;
  isUnknown: boolean;
}

const TANGLISH_KEYWORDS = [
  'evvalavu',
  'evlo',
  'irukka',
  'irukku',
  'enna',
  'venum',
  'vanakkam',
  'eppo',
  'epdi',
  'eppadi',
  'enga',
  'engae',
  'naal',
  'kidaikkuma',
  'sollunga',
  'panna',
  'panrathu',
  'mudiyuma',
  'thevai',
  'ulla',
  'irukinga',
  'theriyuma',
  'velai',
  'vilai',
  'thittam',
  'jym',
];

export function detectLanguage(query: string): 'English' | 'Tamil' | 'Mixed Tamil-English' {
  const lower = query.toLowerCase();
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(query);
  if (hasTamilScript) return 'Tamil';

  const words = lower.split(/[^a-z]+/).filter(Boolean);
  const hasTanglish = TANGLISH_KEYWORDS.some((kw) =>
    words.includes(kw) || (kw.length >= 5 && lower.includes(kw))
  );
  if (hasTanglish) return 'Mixed Tamil-English';
  return 'English';
}

function getFallbackContext(): ChatbotContextData {
  return {
    content: GYM_CONTENT,
    hours: {
      weekdays: TIMINGS.find((t) => t.id === 'tim-weekday')?.hours || '5:30 AM – 10:30 PM',
      saturday: TIMINGS.find((t) => t.id === 'tim-saturday')?.hours || '6:00 AM – 9:00 PM',
      sunday: TIMINGS.find((t) => t.id === 'tim-sunday')?.hours || '7:00 AM – 1:00 PM',
    },
    plans: MEMBERSHIP_PLANS,
    offers: OFFERS,
    trainers: TRAINERS,
    faqs: FAQS,
  };
}

export function getMockChatbotReply(query: string, context?: ChatbotContextData): ChatbotReply {
  const ctx = context || getFallbackContext();
  const q = query.toLowerCase().trim();
  const lang = detectLanguage(query);

  const plansSummary = ctx.plans
    .map((p) => `• ${p.name} (${p.durationLabel}): ${formatCurrency(p.totalPrice)} incl. ${p.gstPercent}% GST`)
    .join('\n');

  const activeOffers = ctx.offers.filter((o) => o.isActive);
  const offersSummary = activeOffers.length
    ? activeOffers.map((o) => `• ${o.code}: ${o.discountLabel} — ${o.title}`).join('\n')
    : 'No active promotions right now.';

  const weekdays = ctx.hours?.weekdays || '5:30 AM – 10:30 PM';
  const saturday = ctx.hours?.saturday || '6:00 AM – 9:00 PM';
  const sunday = ctx.hours?.sunday || '7:00 AM – 1:00 PM';

  // 1. Greeting
  if (/^(hi|hello|hey|vanakkam|வணக்கம்)\b/i.test(q) && q.split(/\s+/).length <= 3) {
    return {
      text:
        lang === 'Tamil'
          ? `வணக்கம்! ${ctx.content.brandName}-க்கு வரவேற்கிறோம். Membership plans, timings, trainers, facilities அல்லது ₹199 trial session பற்றி கேளுங்கள்!`
          : lang === 'Mixed Tamil-English'
          ? `Vanakkam! ${ctx.content.brandName}-ku welcome! Membership price, gym timings, trainers, offers, allathu ₹199 trial pathi enna venumnalum kelunga.`
          : `Hi! Welcome to ${ctx.content.brandName}. Ask me about membership plans, timings, trainers, facilities, offers, or the ₹199 trial session!`,
      language: lang,
      sourcePage: '/',
      isUnknown: false,
    };
  }

  // 2. Swimming pool check (honest answer)
  if (q.includes('swim') || q.includes('pool') || q.includes('நீச்சல்')) {
    return {
      text:
        lang === 'Tamil'
          ? `இல்லை, ${ctx.content.brandName}-ல் swimming pool இல்லை. ஆனால் Strength Zone, Cardio Deck, Functional Turf மற்றும் Ladies-Only Studio உள்ளன.`
          : lang === 'Mixed Tamil-English'
          ? `Illai, ${ctx.content.brandName}-la swimming pool illa. Aana Strength Zone, Cardio Deck, Functional Turf, and Ladies-Only Studio irukku.`
          : `No, ${ctx.content.brandName} does not have a swimming pool. We focus on strength training, cardio, functional turf, a ladies-only studio, and recovery facilities.`,
      language: lang,
      sourcePage: '/facilities',
      isUnknown: false,
    };
  }

  // 3. How to book membership / join
  if (
    (q.includes('book') || q.includes('join') || q.includes('register') || q.includes('சேர்')) &&
    !q.includes('trial')
  ) {
    return {
      text:
        lang === 'Tamil'
          ? `ரொம்ப ஈஸி! முதலில் உங்கள் விருப்பமான membership திட்டத்தை (Monthly Flex, Quarterly Transform அல்லது Annual Peak) தேர்வு செய்யுங்கள். பிறகு "Join Now" பொத்தானை கிளிக் செய்து ₹199 trial முன்பதிவு அல்லது Contact படிவம் மூலம் எங்களைத் தொடர்புகொள்ளுங்கள்.`
          : lang === 'Mixed Tamil-English'
          ? `Romba easy! First unga preferred membership plan select pannunga. Appuram "Join Now" button click panni ₹199 trial book pannunga allathu Contact page-la enquiry submit pannunga.`
          : `It's simple! First pick your preferred membership plan (Monthly Flex, Quarterly Transform, or Annual Peak). Then click "Join Now" to book a ₹199 trial session or submit an enquiry on our Contact page.`,
      language: lang,
      sourcePage: '/booking',
      isUnknown: false,
    };
  }

  // 4. Trial session
  if (q.includes('trial') || q.includes('199') || q.includes('visit') || q.includes('ட்ரையல்')) {
    return {
      text:
        lang === 'Tamil'
          ? `ஒரு நாள் guided trial pass விலை ₹199 மட்டுமே. Trial முடித்த 7 நாட்களுக்குள் membership எடுத்தால் முழு ₹199 கட்டணமும் membership-ல் கழிக்கப்படும். Slot மாற்றவோ ரத்து செய்யவோ 2 மணி நேரம் முன்பே அனுமதி உண்டு.`
          : lang === 'Mixed Tamil-English'
          ? `Aamam! Single-day guided trial session ₹199 mattum dhaan. Trial mudicha 7 naalukku ulla membership edutha andha ₹199 adjust aagum. Slot-ku 2 hours munnaadi reschedule or cancel pannalaam.`
          : `Yes! A single-day guided trial session is ₹199. If you join within 7 days of your trial, the full ₹199 fee is adjusted against your membership. Rescheduling or cancellation is allowed up to 2 hours before the slot.`,
      language: lang,
      sourcePage: '/booking',
      isUnknown: false,
    };
  }

  // 5. Membership plans & prices
  if (
    q.includes('quarterly') ||
    q.includes('monthly') ||
    q.includes('annual') ||
    q.includes('plan') ||
    q.includes('fee') ||
    q.includes('price') ||
    q.includes('cost') ||
    q.includes('evvalavu') ||
    q.includes('evlo') ||
    q.includes('vilai') ||
    q.includes('membership') ||
    q.includes('திட்ட') ||
    q.includes('விலை') ||
    q.includes('உறுப்பினர்')
  ) {
    return {
      text:
        lang === 'Tamil'
          ? `எங்களிடம் உள்ள membership திட்டங்கள் (GST உட்பட demo விலைகள்):\n${plansSummary}\nமேலும் விவரங்கள் வேண்டுமா?`
          : lang === 'Mixed Tamil-English'
          ? `Engaloda sample/demo membership plans (GST oda):\n${plansSummary}\nFinal confirmation front desk moolama nadakkum.`
          : `Our sample/demo membership plans (GST-inclusive) are:\n${plansSummary}\nAll prices are clearly labelled demo estimates for this frontend preview.`,
      language: lang,
      sourcePage: '/plans',
      isUnknown: false,
    };
  }

  // 6. Gym timings
  if (
    q.includes('timing') ||
    q.includes('hour') ||
    q.includes('open') ||
    q.includes('close') ||
    q.includes('time') ||
    q.includes('eppo') ||
    q.includes('நேரம்')
  ) {
    return {
      text:
        lang === 'Tamil'
          ? `${ctx.content.brandName} திறந்திருக்கும் நேரங்கள்:\n• திங்கள் – வெள்ளி: ${weekdays}\n• சனிக்கிழமை: ${saturday}\n• ஞாயிற்றுக்கிழமை: ${sunday} (open gym floor மட்டும்)`
          : lang === 'Mixed Tamil-English'
          ? `Gym Timings:\n• Mon–Fri: ${weekdays}\n• Saturday: ${saturday}\n• Sunday: ${sunday} (open floor mattum).`
          : `Gym Timings:\n• Mon–Fri: ${weekdays}\n• Saturday: ${saturday}\n• Sunday: ${sunday} (open gym floor only)\n• Closed on Pongal, Independence Day, and Diwali.`,
      language: lang,
      sourcePage: '/timings',
      isUnknown: false,
    };
  }

  // 7. Ladies-only batch
  if (q.includes('ladies') || q.includes('women') || q.includes('female') || q.includes('பெண்கள்')) {
    return {
      text:
        lang === 'Tamil'
          ? `ஆம்! Priya Sundaram வழிநடத்தும் பிரத்யேக Ladies-Only batches உள்ளன:\n• காலை: 9:30 AM – 11:00 AM (திங்கள்–சனி)\n• மாலை: 4:00 PM – 5:30 PM (திங்கள்–வெள்ளி)`
          : lang === 'Mixed Tamil-English'
          ? `Aamam! Ladies-Only batch irukku (Coach Priya Sundaram):\n• Morning: 9:30 AM – 11:00 AM (Mon–Sat)\n• Evening: 4:00 PM – 5:30 PM (Mon–Fri).`
          : `Yes! We have dedicated Ladies-Only batches led by Priya Sundaram:\n• Morning: 9:30 AM – 11:00 AM (Mon–Sat)\n• Evening: 4:00 PM – 5:30 PM (Mon–Fri).`,
      language: lang,
      sourcePage: '/timings',
      isUnknown: false,
    };
  }

  // 8. Trainers / Personal training
  if (
    q.includes('personal train') ||
    q.includes('pt') ||
    q.includes('coach') ||
    q.includes('trainer') ||
    q.includes('பயிற்சியாளர்')
  ) {
    const names = ctx.trainers.map((t) => t.name).join(', ');
    return {
      text:
        lang === 'Tamil'
          ? `எங்களிடம் ${ctx.trainers.length} சான்றளிக்கப்பட்ட trainers உள்ளனர் (${names}). அனைவரும் தமிழ் மற்றும் ஆங்கிலத்தில் பயிற்சி அளிக்கின்றனர். Quarterly-ல் 2 மற்றும் Annual-ல் 6 இலவச PT அறிமுக வகுப்புகள் உண்டு.`
          : lang === 'Mixed Tamil-English'
          ? `Engakitta ${ctx.trainers.length} certified trainers irukkanga (${names}). Ellarum English & Tamil pesuvaanga. Quarterly-la 2 intro PT sessions, Annual-la 6 sessions kidaikkum.`
          : `Yes, we have ${ctx.trainers.length} certified coaches (${names}) — all comfortable in English and Tamil. Quarterly includes 2 intro PT sessions and Annual includes 6.`,
      language: lang,
      sourcePage: '/trainers',
      isUnknown: false,
    };
  }

  // 9. Training programmes
  if (q.includes('program') || q.includes('class') || q.includes('workout') || q.includes('hiit') || q.includes('strength') || q.includes('weight loss')) {
    return {
      text:
        lang === 'Tamil'
          ? `எங்கள் முக்கிய training programmes: Strength & Hypertrophy, Fat Loss & Conditioning, Ladies-Only Studio மற்றும் 1-on-1 Personal Training.`
          : lang === 'Mixed Tamil-English'
          ? `Engaloda main programmes: Strength & Hypertrophy, Fat Loss & Conditioning, Ladies-Only Studio, and 1-on-1 Personal Training.`
          : `Our popular training programmes include Strength & Hypertrophy, Fat Loss & Conditioning, Ladies-Only Studio batches, Mobility & Core Flow, and 1-on-1 Personal Training.`,
      language: lang,
      sourcePage: '/timings',
      isUnknown: false,
    };
  }

  // 10. Facilities
  if (q.includes('facilit') || q.includes('equipment') || q.includes('locker') || q.includes('shower') || q.includes('steam') || q.includes('வசதி')) {
    return {
      text:
        lang === 'Tamil'
          ? `${ctx.content.brandName} வசதிகள்: Heavy Strength & Free-Weights Zone (4 power racks, 2.5–50 kg dumbbells), Cardio Deck, 25m Functional Turf, Ladies-Only Studio, Digital Lockers, Hot Showers மற்றும் Steam Room (Annual).`
          : lang === 'Mixed Tamil-English'
          ? `Facilities list: Heavy Strength Zone (4 power racks, 2.5–50 kg dumbbells), Cardio Deck, 25m Functional Turf, Ladies-Only Studio, Digital Lockers, Hot Showers, and Steam Room (Annual plan).`
          : `Our facilities include the Heavy Strength & Free-Weights Zone (4 power racks, dumbbells up to 50 kg), Cardio Deck, 25m Functional Turf, Ladies-Only Studio, digital lockers, hot showers, and a steam room (Annual Peak).`,
      language: lang,
      sourcePage: '/facilities',
      isUnknown: false,
    };
  }

  // 11. Special offers
  if (q.includes('offer') || q.includes('discount') || q.includes('student') || q.includes('promo') || q.includes('சலுகை')) {
    return {
      text:
        lang === 'Tamil'
          ? `தற்போதுள்ள சலுகைகள்:\n${offersSummary}`
          : lang === 'Mixed Tamil-English'
          ? `Ippo irukka active offers:\n${offersSummary}`
          : `Active offers:\n${offersSummary}`,
      language: lang,
      sourcePage: '/offers',
      isUnknown: false,
    };
  }

  // 12. Location & contact
  if (
    q.includes('location') ||
    q.includes('address') ||
    q.includes('where') ||
    q.includes('enga') ||
    q.includes('engae') ||
    q.includes('parking') ||
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('call') ||
    q.includes('email') ||
    q.includes('முகவரி') ||
    q.includes('தொடர்பு')
  ) {
    return {
      text:
        lang === 'Tamil'
          ? `முகவரி: ${ctx.content.address}\nதொலைபேசி: ${ctx.content.phone}\nமின்னஞ்சல்: ${ctx.content.email}`
          : lang === 'Mixed Tamil-English'
          ? `Address: ${ctx.content.address}\nPhone: ${ctx.content.phone}\nEmail: ${ctx.content.email}\nFree two-wheeler & limited four-wheeler parking irukku.`
          : `Address: ${ctx.content.address}\nPhone: ${ctx.content.phone}\nEmail: ${ctx.content.email}\nComplimentary two-wheeler and limited four-wheeler parking is available.`,
      language: lang,
      sourcePage: '/contact',
      isUnknown: false,
    };
  }

  // 13. Fallback keyword search across live FAQs
  const matchedFaq = ctx.faqs.find((faq) =>
    faq.question
      .toLowerCase()
      .split(' ')
      .filter((w) => w.length > 4)
      .some((w) => q.includes(w))
  );
  if (matchedFaq) {
    return {
      text: matchedFaq.answer,
      language: lang,
      sourcePage: matchedFaq.sourcePage,
      isUnknown: false,
    };
  }

  // 14. Unknown-answer fallback in the user's language style
  return {
    text:
      lang === 'Tamil'
        ? `இந்தக் கேள்விக்கான துல்லியமான தகவல் எங்கள் வெளியிடப்பட்ட ${ctx.content.brandName} விவரங்களில் தற்போது இல்லை. எங்கள் Contact பக்கம் மூலம் எங்கள் front-desk குழுவைத் தொடர்புகொள்ள விரும்புகிறீர்களா?`
        : lang === 'Mixed Tamil-English'
        ? `Indha vishayam pathi published ${ctx.content.brandName} details-la ippo illa. Indha kelviyai engal front-desk staff-ku anuppa virumbureengala?`
        : `I don't have that exact information in our published ${ctx.content.brandName} details yet. Would you like to contact our front-desk team with this question?`,
    language: lang,
    isUnknown: true,
  };
}

export function extractMockEnquiryInfo(text: string): ExtractedEnquiryInfo {
  const lower = text.toLowerCase();
  const phoneMatch = text.match(/\b\d{10}\b/);
  const budgetMatch = text.match(/(?:budget|around|rs\.?|₹)\s*(\d{3,6})/i);

  let fitnessGoal: ExtractedEnquiryInfo['fitnessGoal'] = '';
  if (lower.includes('gain') || lower.includes('muscle') || lower.includes('bulk')) fitnessGoal = 'Muscle gain';
  else if (lower.includes('loss') || lower.includes('lose') || lower.includes('fat')) fitnessGoal = 'Weight loss';
  else if (lower.includes('sport') || lower.includes('marathon') || lower.includes('football')) fitnessGoal = 'Sport';
  else if (lower.includes('fitness') || lower.includes('stamina') || lower.includes('health')) fitnessGoal = 'General fitness';

  let interest: ExtractedEnquiryInfo['interest'] = '';
  if (lower.includes('trial')) interest = 'Trial';
  else if (lower.includes('personal') || lower.includes('pt')) interest = 'Personal training';
  else if (lower.includes('price') || lower.includes('cost') || lower.includes('evvalavu') || lower.includes('evlo')) interest = 'Pricing';
  else if (lower.includes('plan') || lower.includes('join') || lower.includes('membership')) interest = 'Membership';

  let preferredTime = '';
  if (lower.includes('morning')) preferredTime = 'Morning';
  else if (lower.includes('evening')) preferredTime = 'Evening';
  else if (lower.includes('afternoon')) preferredTime = 'Afternoon';

  const notes: string[] = [];
  const ageMatch = text.match(/\b(1[0-7])\s*(?:yrs|yr|years|age)?\b/i);
  if (ageMatch) notes.push(`Person is under 18 (${ageMatch[1]} yrs) — parent consent required.`);
  if (lower.includes('ladies') || lower.includes('women')) notes.push('Requested Ladies-Only batch.');

  return {
    name: '',
    phone: phoneMatch ? phoneMatch[0] : '',
    fitnessGoal,
    interest,
    preferredTime,
    budget: budgetMatch ? `₹${Number(budgetMatch[1]).toLocaleString('en-IN')}` : '',
    additionalNotes: notes.join(' '),
  };
}

export const OWNER_AI_PRESETS: {
  question: string;
  answer: string;
  metricLabel: string;
  metricValue: string;
  chartType: 'source' | 'lost' | 'staff' | 'trials';
}[] = [
  {
    question: 'Which source brought the most members last month?',
    answer:
      'Website generated the highest total joined members (22 members, 32.4% conversion), while Referral had the highest conversion rate (50.0% — 18 joined out of 36 enquiries). All numbers are Phase 1 demo analytics.',
    metricLabel: 'Top Volume Source',
    metricValue: 'Website (22 joined)',
    chartType: 'source',
  },
  {
    question: 'How many trial visitors did not join?',
    answer:
      'Across the 6-month demo dataset, out of 85 completed trials (78.4% show-up rate), 39 visitors did not convert into memberships. The most common follow-up gap was within 48 hours of the trial.',
    metricLabel: 'Trial Non-Conversions',
    metricValue: '39 visitors (Demo)',
    chartType: 'trials',
  },
  {
    question: 'Which staff member has the highest conversion?',
    answer:
      'Kavya Subramanian leads with a 31.8% conversion rate (14 joined from 44 handled leads, 2 overdue follow-ups). Rohan Venkatesh follows closely at 28.2% (11 joined from 39 handled leads, 0 overdue follow-ups).',
    metricLabel: 'Highest Conversion',
    metricValue: 'Kavya (31.8%)',
    chartType: 'staff',
  },
  {
    question: 'What are the most common Lost reasons?',
    answer:
      'Timing / Shift mismatch (14 leads) is the top Lost reason, followed by Price / Budget (11 leads), Distance / Commute (9 leads), and Swimming pool unavailable (6 leads).',
    metricLabel: 'Top Lost Reason',
    metricValue: 'Timing mismatch (14)',
    chartType: 'lost',
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-1',
    sender: 'assistant',
    text: 'Vanakkam! Welcome to FITZONE. Ask me about membership plans, timings, ladies-only batches, trainers, facilities, or the ₹199 trial pass in English, Tamil (தமிழ்), or Tanglish.',
    timestamp: 'Just now',
    language: 'Mixed Tamil-English',
    sourcePage: '/',
  },
];
