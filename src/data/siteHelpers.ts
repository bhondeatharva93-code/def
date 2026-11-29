import {
  CatalogItem,
  CategoryItem,
  normalizeCatalogItem,
  normalizeCategoryItem,
  prepareFirestorePayload,
} from './catalogHelpers';
import { escapeCsvCell } from './csvHelpers';
import {
  AboutContent,
  BannerItem,
  ContactContent,
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_HOME_CONTENT,
  DEFAULT_OFFERS,
  DEFAULT_OFFERS_CONTENT,
  DEFAULT_SITE_SETTINGS,
  EnquiryItem,
  EnquiryStatus,
  FaqItem,
  HomeContent,
  OfferItem,
  OffersContent,
  SEO_PAGE_META,
  SeoPageKey,
  SiteContentBundle,
  SiteSettings,
  SpecialityItem,
  StepItem,
} from './siteDefaults';

export const ENQUIRY_STATUSES: EnquiryStatus[] = ['new', 'contacted', 'quoted', 'closed'];

function pickStr(val: unknown, fallback: string, maxLen = 1999): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.length > 0) return trimmed.slice(0, maxLen);
  }
  return fallback;
}

function pickOptionalStr(val: unknown, fallback: string, maxLen = 1999): string {
  if (typeof val === 'string') {
    return val.trim().slice(0, maxLen);
  }
  return fallback;
}

function pickStrList(val: unknown, fallback: string[], maxItems = 20, maxItemLen = 1000): string[] {
  if (Array.isArray(val)) {
    const cleaned = val
      .map((item) => (typeof item === 'string' ? item.trim().slice(0, maxItemLen) : ''))
      .filter(Boolean)
      .slice(0, maxItems);
    if (cleaned.length > 0) return cleaned;
  }
  return fallback.slice();
}

export function parseYoutubeVideoId(urlRaw: string): string | null {
  const input = String(urlRaw || '').trim();
  if (!input) return null;

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isYoutubeHost =
    host === 'youtu.be' ||
    host === 'www.youtu.be' ||
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com';

  if (!isYoutubeHost) return null;

  let candidate = '';
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } else {
    const segs = parsed.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
    if (segs[0] === 'watch' || segs.length === 0) {
      candidate = parsed.searchParams.get('v') || '';
    } else if (segs[0] === 'shorts' || segs[0] === 'embed' || segs[0] === 'live') {
      candidate = segs[1] || '';
    } else {
      candidate = parsed.searchParams.get('v') || '';
    }
  }

  if (!/^[A-Za-z0-9_-]{11}$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function extractYoutubeIdFromUrl(url: string): string {
  const strict = parseYoutubeVideoId(url);
  if (strict) return strict;
  const m = String(url || '').match(
    /(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,20})/
  );
  return m ? m[1] : 'FoTHBvSVRA4';
}

export function normalizeOfferItem(raw: Partial<OfferItem>, index = 0): OfferItem {
  return {
    id: String(raw.id || '').trim(),
    title: pickStr(raw.title, 'Special Offer', 200),
    href: pickStr(raw.href, '/shop?sort=discount', 500),
    img: pickOptionalStr(raw.img, '', 1999),
    objectPosition: pickStr(raw.objectPosition, '50% 50%', 40),
    alt: pickOptionalStr(raw.alt, '', 300),
    icon: pickStr(raw.icon, 'tag', 40),
    visible: raw.visible !== false,
    order:
      typeof raw.order === 'number' && Number.isFinite(raw.order)
        ? Math.round(raw.order)
        : index,
    ...(raw.createdAt !== undefined ? { createdAt: raw.createdAt } : {}),
    ...(raw.updatedAt !== undefined ? { updatedAt: raw.updatedAt } : {}),
  };
}

export function validateOfferItem(offer: Partial<OfferItem>): Record<string, string> {
  const errors: Record<string, string> = {};
  const id = String(offer.id || '').trim();
  if (!id) {
    errors.id = 'ID is required.';
  } else if (id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    errors.id = 'ID may only contain letters, numbers, "-" and "_" (max 128 chars).';
  }
  const title = String(offer.title || '').trim();
  if (!title) errors.title = 'Title is required.';
  else if (title.length > 200) errors.title = 'Title must be 200 characters or less.';

  const href = String(offer.href || '').trim();
  if (!href) errors.href = 'Link target is required.';
  else if (href.length > 500) errors.href = 'Link target must be 500 characters or less.';

  if (offer.img && String(offer.img).length >= 2000) {
    errors.img = 'Image URL must be under 2,000 characters.';
  }
  return errors;
}

export function prepareOfferPayload(raw: Partial<OfferItem>): Record<string, unknown> {
  const n = normalizeOfferItem(raw, 0);
  return {
    id: n.id,
    title: n.title.slice(0, 200),
    href: n.href.slice(0, 500),
    img: n.img.slice(0, 1999),
    objectPosition: n.objectPosition.slice(0, 40),
    alt: (n.alt || n.title).slice(0, 300),
    icon: n.icon.slice(0, 40),
    visible: Boolean(n.visible),
    order: Math.max(-1000, Math.min(10000, Math.round(n.order))),
  };
}

export function mergeOffersForStorefront(
  remoteOffers: OfferItem[],
  fallbackOffers: OfferItem[] = DEFAULT_OFFERS
): { offers: OfferItem[]; usedFallback: boolean } {
  const source = remoteOffers.length > 0 ? remoteOffers : fallbackOffers;
  const offers = source
    .map((o, idx) => normalizeOfferItem(o, idx))
    .filter((o) => o.visible !== false)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  return {
    offers,
    usedFallback: remoteOffers.length === 0,
  };
}

export function normalizeSiteSettings(raw: Partial<SiteSettings> | null | undefined): SiteSettings {
  const src = raw || {};
  const seoOut = {} as Record<SeoPageKey, { title: string; description: string }>;
  const rawSeo = (src.seo && typeof src.seo === 'object' ? src.seo : {}) as Record<
    string,
    { title?: unknown; description?: unknown }
  >;

  for (const meta of SEO_PAGE_META) {
    const def = DEFAULT_SITE_SETTINGS.seo[meta.key];
    const entry = rawSeo[meta.key] || {};
    seoOut[meta.key] = {
      title: pickStr(entry.title, def.title, 200),
      description: pickStr(entry.description, def.description, 400),
    };
  }

  const rawWa = String(src.whatsappNumber ?? DEFAULT_SITE_SETTINGS.whatsappNumber).replace(/\D/g, '');
  const previewSec = Number(src.previewSeconds);
  const startSec = Number(src.previewStartSeconds);

  return {
    brandName: pickStr(src.brandName, DEFAULT_SITE_SETTINGS.brandName, 120),
    tagline: pickStr(src.tagline, DEFAULT_SITE_SETTINGS.tagline, 300),
    whatsappNumber: rawWa.length >= 10 && rawWa.length <= 15 ? rawWa : DEFAULT_SITE_SETTINGS.whatsappNumber,
    phones: pickStrList(src.phones, DEFAULT_SITE_SETTINGS.phones, 10, 40),
    email: pickStr(src.email, DEFAULT_SITE_SETTINGS.email, 254),
    hours: pickStr(src.hours, DEFAULT_SITE_SETTINGS.hours, 120),
    footerAddressLines: pickStrList(
      src.footerAddressLines,
      DEFAULT_SITE_SETTINGS.footerAddressLines,
      6,
      200
    ),
    mapsQuery: pickStr(src.mapsQuery, DEFAULT_SITE_SETTINGS.mapsQuery, 500),
    mapsEmbedUrl: pickOptionalStr(src.mapsEmbedUrl, DEFAULT_SITE_SETTINGS.mapsEmbedUrl, 1999),
    youtubeUrl: pickStr(src.youtubeUrl, DEFAULT_SITE_SETTINGS.youtubeUrl, 500),
    previewStartSeconds:
      Number.isFinite(startSec) && startSec >= 0 && startSec <= 36000
        ? Math.round(startSec)
        : DEFAULT_SITE_SETTINGS.previewStartSeconds,
    previewSeconds:
      Number.isFinite(previewSec) && previewSec >= 5 && previewSec <= 60
        ? Math.round(previewSec)
        : Number.isFinite(previewSec) && previewSec > 0
        ? Math.min(60, Math.max(5, Math.round(previewSec)))
        : DEFAULT_SITE_SETTINGS.previewSeconds,
    showOncePerSession:
      typeof src.showOncePerSession === 'boolean'
        ? src.showOncePerSession
        : DEFAULT_SITE_SETTINGS.showOncePerSession,
    introVideoEnabled:
      typeof src.introVideoEnabled === 'boolean'
        ? src.introVideoEnabled
        : DEFAULT_SITE_SETTINGS.introVideoEnabled,
    cloudinaryCloudName: pickOptionalStr(src.cloudinaryCloudName, '', 120),
    cloudinaryUploadPreset: pickOptionalStr(src.cloudinaryUploadPreset, '', 120),
    seo: seoOut,
    ...(src.updatedAt !== undefined ? { updatedAt: src.updatedAt } : {}),
  };
}

export function prepareSiteSettingsPayload(raw: Partial<SiteSettings>): Record<string, unknown> {
  const n = normalizeSiteSettings(raw);
  return {
    brandName: n.brandName,
    tagline: n.tagline,
    whatsappNumber: n.whatsappNumber,
    phones: n.phones,
    email: n.email,
    hours: n.hours,
    footerAddressLines: n.footerAddressLines,
    mapsQuery: n.mapsQuery,
    mapsEmbedUrl: n.mapsEmbedUrl,
    youtubeUrl: n.youtubeUrl,
    previewStartSeconds: n.previewStartSeconds,
    previewSeconds: n.previewSeconds,
    showOncePerSession: n.showOncePerSession,
    introVideoEnabled: n.introVideoEnabled,
    cloudinaryCloudName: n.cloudinaryCloudName,
    cloudinaryUploadPreset: n.cloudinaryUploadPreset,
    seo: n.seo,
  };
}

/* ---------- Offer Banners (Asia/Kolkata Date Logic & Validation) ---------- */
export type BannerStatus = 'live' | 'scheduled' | 'expired' | 'hidden';

const IST_OFFSET_MS = 330 * 60 * 1000;

export function getKolkataDateString(nowMs = Date.now()): string {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateInput(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

function normalizeBannerDateField(val: unknown): string {
  const trimmed = typeof val === 'string' ? val.trim() : '';
  if (!trimmed) return '';
  return isValidDateInput(trimmed) ? trimmed : '';
}

export function normalizeBannerItem(raw: Partial<BannerItem>, index = 0): BannerItem {
  return {
    id: String(raw.id || '').trim(),
    title: pickOptionalStr(raw.title, '', 200),
    alt: pickOptionalStr(raw.alt, '', 300),
    desktopImg: pickOptionalStr(raw.desktopImg, '', 1999),
    mobileImg: pickOptionalStr(raw.mobileImg, '', 1999),
    href: pickStr(raw.href, '/offers', 500),
    showOnHome: typeof raw.showOnHome === 'boolean' ? raw.showOnHome : true,
    showOnOffersPage: typeof raw.showOnOffersPage === 'boolean' ? raw.showOnOffersPage : true,
    startDate: normalizeBannerDateField(raw.startDate),
    endDate: normalizeBannerDateField(raw.endDate),
    enabled: raw.enabled !== false,
    order:
      typeof raw.order === 'number' && Number.isFinite(raw.order)
        ? Math.round(raw.order)
        : index,
    ...(raw.createdAt !== undefined ? { createdAt: raw.createdAt } : {}),
    ...(raw.updatedAt !== undefined ? { updatedAt: raw.updatedAt } : {}),
  };
}

export function validateBannerItem(banner: Partial<BannerItem>): Record<string, string> {
  const errors: Record<string, string> = {};
  const id = String(banner.id || '').trim();
  if (!id) {
    errors.id = 'Document ID is required.';
  } else if (id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    errors.id = 'ID may only contain letters, numbers, "-" and "_" (max 128 chars).';
  }

  const title = String(banner.title || '').trim();
  if (!title) {
    errors.title = 'Internal title is required.';
  } else if (title.length > 200) {
    errors.title = 'Title must be 200 characters or less.';
  }

  const desktopImg = String(banner.desktopImg || '').trim();
  if (!desktopImg) {
    errors.desktopImg = 'Desktop banner image URL is required.';
  } else if (desktopImg.length >= 2000) {
    errors.desktopImg = 'Desktop image URL must be under 2,000 characters.';
  }

  const mobileImg = String(banner.mobileImg || '').trim();
  if (mobileImg.length >= 2000) {
    errors.mobileImg = 'Mobile image URL must be under 2,000 characters.';
  }

  const href = String(banner.href || '').trim();
  if (!href) {
    errors.href = 'Link target is required.';
  } else if (href.length > 500) {
    errors.href = 'Link must be 500 characters or less.';
  } else if (!/^(\/|#|https?:\/\/)/i.test(href)) {
    errors.href = 'Link must be a site path (starting with /) or a full https:// URL.';
  }

  const startDate = String(banner.startDate || '').trim();
  const endDate = String(banner.endDate || '').trim();
  if (startDate && !isValidDateInput(startDate)) {
    errors.startDate = 'Enter a valid start date (YYYY-MM-DD).';
  }
  if (endDate && !isValidDateInput(endDate)) {
    errors.endDate = 'Enter a valid end date (YYYY-MM-DD).';
  }
  if (
    startDate &&
    endDate &&
    isValidDateInput(startDate) &&
    isValidDateInput(endDate) &&
    endDate <= startDate
  ) {
    errors.endDate = 'End date must be after the start date.';
  }

  if (String(banner.alt || '').trim().length > 300) {
    errors.alt = 'Alt text must be 300 characters or less.';
  }

  return errors;
}

export function prepareBannerPayload(raw: Partial<BannerItem>): Record<string, unknown> {
  const n = normalizeBannerItem(raw, 0);
  return {
    id: n.id,
    title: (n.title || 'Banner').slice(0, 200),
    alt: (n.alt || n.title || 'Promotional banner').slice(0, 300),
    desktopImg: n.desktopImg.slice(0, 1999),
    mobileImg: n.mobileImg.slice(0, 1999),
    href: n.href.slice(0, 500),
    showOnHome: Boolean(n.showOnHome),
    showOnOffersPage: Boolean(n.showOnOffersPage),
    startDate: n.startDate,
    endDate: n.endDate,
    enabled: Boolean(n.enabled),
    order: Math.max(-1000, Math.min(10000, Math.round(n.order))),
  };
}

export function getBannerStatus(
  banner: Partial<BannerItem>,
  todayIst = getKolkataDateString()
): BannerStatus {
  if (!banner || banner.enabled === false) return 'hidden';
  const start = normalizeBannerDateField(banner.startDate);
  const end = normalizeBannerDateField(banner.endDate);
  if (start && todayIst < start) return 'scheduled';
  if (end && todayIst > end) return 'expired';
  return 'live';
}

export function getBannerDaysRemaining(
  banner: Partial<BannerItem>,
  todayIst = getKolkataDateString()
): number | null {
  const end = normalizeBannerDateField(banner.endDate);
  if (!end || !isValidDateInput(todayIst)) return null;
  const [ey, em, ed] = end.split('-').map(Number);
  const [ty, tm, td] = todayIst.split('-').map(Number);
  const diffMs = Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td);
  return Math.round(diffMs / 86400000);
}

export function getExpiringSoonBanners(
  banners: BannerItem[],
  withinDays = 3,
  todayIst = getKolkataDateString()
): Array<{ banner: BannerItem; daysRemaining: number }> {
  const list: Array<{ banner: BannerItem; daysRemaining: number }> = [];
  for (const b of banners) {
    if (getBannerStatus(b, todayIst) !== 'live') continue;
    const days = getBannerDaysRemaining(b, todayIst);
    if (days !== null && days >= 0 && days <= withinDays) {
      list.push({ banner: b, daysRemaining: days });
    }
  }
  return list.sort((a, b) => a.daysRemaining - b.daysRemaining || a.banner.order - b.banner.order);
}

export function filterLiveBannersForStorefront(
  banners: BannerItem[],
  pageTarget?: 'home' | 'offers',
  nowMs = Date.now(),
  maxCount = 5
): BannerItem[] {
  const todayIst = getKolkataDateString(nowMs);
  return banners
    .map((b, idx) => normalizeBannerItem(b, idx))
    .filter((b) => Boolean(b.id && b.desktopImg))
    .filter((b) => getBannerStatus(b, todayIst) === 'live')
    .filter((b) => {
      if (pageTarget === 'home') return b.showOnHome;
      if (pageTarget === 'offers') return b.showOnOffersPage;
      return true;
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
    .slice(0, maxCount);
}

function normalizeSpecialities(
  raw: unknown,
  fallback: SpecialityItem[]
): SpecialityItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return fallback.map((s) => ({ ...s }));
  }
  const cleaned = raw
    .map((item, idx) => {
      if (typeof item === 'string') {
        const title = item.trim().slice(0, 200);
        if (!title) return null;
        return {
          icon: fallback[idx % fallback.length]?.icon || 'checkcircle',
          title,
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as { icon?: unknown; title?: unknown };
        const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 200) : '';
        if (!title) return null;
        const icon =
          typeof obj.icon === 'string' && obj.icon.trim()
            ? obj.icon.trim().slice(0, 40)
            : fallback[idx % fallback.length]?.icon || 'checkcircle';
        return { icon, title };
      }
      return null;
    })
    .filter((x): x is SpecialityItem => Boolean(x))
    .slice(0, 20);
  return cleaned.length ? cleaned : fallback.map((s) => ({ ...s }));
}

function normalizeSteps(raw: unknown, fallback: StepItem[]): StepItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return fallback.map((s) => ({ ...s }));
  }
  const cleaned = raw
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as { icon?: unknown; title?: unknown; text?: unknown };
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
      const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 300) : '';
      if (!title && !text) return null;
      return {
        icon:
          typeof obj.icon === 'string' && obj.icon.trim()
            ? obj.icon.trim().slice(0, 40)
            : fallback[idx % fallback.length]?.icon || 'bolt',
        title: title || fallback[idx]?.title || `Step ${idx + 1}`,
        text,
      };
    })
    .filter((x): x is StepItem => Boolean(x))
    .slice(0, 10);
  return cleaned.length ? cleaned : fallback.map((s) => ({ ...s }));
}

function normalizeFaq(raw: unknown, fallback: FaqItem[]): FaqItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return fallback.map((f) => ({ ...f }));
  }
  const cleaned = raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as { q?: unknown; a?: unknown };
      const q = typeof obj.q === 'string' ? obj.q.trim().slice(0, 300) : '';
      const a = typeof obj.a === 'string' ? obj.a.trim().slice(0, 1500) : '';
      if (!q || !a) return null;
      return { q, a };
    })
    .filter((x): x is FaqItem => Boolean(x))
    .slice(0, 20);
  return cleaned.length ? cleaned : fallback.map((f) => ({ ...f }));
}

export function normalizeHomeContent(raw: Partial<HomeContent> | null | undefined): HomeContent {
  const s = raw || {};
  const d = DEFAULT_HOME_CONTENT;
  return {
    announcementBar: pickStr(s.announcementBar, d.announcementBar, 400),
    heroEyebrow: pickStr(s.heroEyebrow, d.heroEyebrow, 200),
    heroTitle: pickStr(s.heroTitle, d.heroTitle, 240),
    heroSubtitle: pickStr(s.heroSubtitle, d.heroSubtitle, 800),
    heroPrimaryCta: pickStr(s.heroPrimaryCta, d.heroPrimaryCta, 80),
    heroSecondaryCta: pickStr(s.heroSecondaryCta, d.heroSecondaryCta, 80),
    finderEyebrow: pickStr(s.finderEyebrow, d.finderEyebrow, 120),
    finderTitle: pickStr(s.finderTitle, d.finderTitle, 240),
    finderDescription: pickStr(s.finderDescription, d.finderDescription, 800),
    finderPrimaryCta: pickStr(s.finderPrimaryCta, d.finderPrimaryCta, 80),
    finderSecondaryCta: pickStr(s.finderSecondaryCta, d.finderSecondaryCta, 80),
    finderProofPoints: pickStrList(s.finderProofPoints, d.finderProofPoints, 6, 160),
    categoriesEyebrow: pickStr(s.categoriesEyebrow, d.categoriesEyebrow, 120),
    categoriesTitle: pickStr(s.categoriesTitle, d.categoriesTitle, 160),
    categoriesLinkText: pickStr(s.categoriesLinkText, d.categoriesLinkText, 80),
    bestEyebrow: pickStr(s.bestEyebrow, d.bestEyebrow, 120),
    bestTitle: pickStr(s.bestTitle, d.bestTitle, 160),
    bestSubtitle: pickStr(s.bestSubtitle, d.bestSubtitle, 300),
    dealsEyebrow: pickStr(s.dealsEyebrow, d.dealsEyebrow, 120),
    dealsTitle: pickStr(s.dealsTitle, d.dealsTitle, 160),
    dealsSubtitle: pickStr(s.dealsSubtitle, d.dealsSubtitle, 300),
    dealsLinkText: pickStr(s.dealsLinkText, d.dealsLinkText, 80),
    builderEyebrow: pickStr(s.builderEyebrow, d.builderEyebrow, 120),
    builderTitle: pickStr(s.builderTitle, d.builderTitle, 200),
    builderDescription: pickStr(s.builderDescription, d.builderDescription, 800),
    builderPrimaryCta: pickStr(s.builderPrimaryCta, d.builderPrimaryCta, 80),
    builderSecondaryCta: pickStr(s.builderSecondaryCta, d.builderSecondaryCta, 80),
    specialitiesEyebrow: pickStr(s.specialitiesEyebrow, d.specialitiesEyebrow, 120),
    specialitiesTitle: pickStr(s.specialitiesTitle, d.specialitiesTitle, 160),
    specialitiesDescription: pickStr(s.specialitiesDescription, d.specialitiesDescription, 800),
    specialities: normalizeSpecialities(s.specialities, d.specialities),
    emiEyebrow: pickStr(s.emiEyebrow, d.emiEyebrow, 120),
    emiTitle: pickStr(s.emiTitle, d.emiTitle, 160),
    emiSubtitle: pickStr(s.emiSubtitle, d.emiSubtitle, 300),
    stepsEyebrow: pickStr(s.stepsEyebrow, d.stepsEyebrow, 120),
    stepsTitle: pickStr(s.stepsTitle, d.stepsTitle, 160),
    steps: normalizeSteps(s.steps, d.steps),
    brandsEyebrow: pickStr(s.brandsEyebrow, d.brandsEyebrow, 120),
    brandsTitle: pickStr(s.brandsTitle, d.brandsTitle, 160),
    recentEyebrow: pickStr(s.recentEyebrow, d.recentEyebrow, 120),
    recentTitle: pickStr(s.recentTitle, d.recentTitle, 160),
    faqEyebrow: pickStr(s.faqEyebrow, d.faqEyebrow, 120),
    faqTitle: pickStr(s.faqTitle, d.faqTitle, 160),
    faqSubtitle: pickStr(s.faqSubtitle, d.faqSubtitle, 300),
    faqClosingPrefix: pickStr(s.faqClosingPrefix, d.faqClosingPrefix, 120),
    faqClosingWaText: pickStr(s.faqClosingWaText, d.faqClosingWaText, 120),
    faqClosingContactText: pickStr(s.faqClosingContactText, d.faqClosingContactText, 120),
    faq: normalizeFaq(s.faq, d.faq),
    ctaEyebrow: pickStr(s.ctaEyebrow, d.ctaEyebrow, 120),
    ctaTitle: pickStr(s.ctaTitle, d.ctaTitle, 200),
    ctaDescription: pickStr(s.ctaDescription, d.ctaDescription, 600),
    ctaPrimaryText: pickStr(s.ctaPrimaryText, d.ctaPrimaryText, 80),
    ctaSecondaryText: pickStr(s.ctaSecondaryText, d.ctaSecondaryText, 80),
  };
}

export function normalizeAboutContent(raw: Partial<AboutContent> | null | undefined): AboutContent {
  const s = raw || {};
  const d = DEFAULT_ABOUT_CONTENT;
  return {
    eyebrow: pickStr(s.eyebrow, d.eyebrow, 120),
    heading: pickStr(s.heading, d.heading, 200),
    intro: pickStr(s.intro, d.intro, 800),
    storyParagraphs: pickStrList(s.storyParagraphs, d.storyParagraphs, 15, 1200),
    highlight1Title: pickStr(s.highlight1Title, d.highlight1Title, 160),
    highlight1Text: pickStr(s.highlight1Text, d.highlight1Text, 400),
    highlight2Title: pickStr(s.highlight2Title, d.highlight2Title, 160),
    highlight2Text: pickStr(s.highlight2Text, d.highlight2Text, 400),
    highlight3Badge: pickStr(s.highlight3Badge, d.highlight3Badge, 60),
    highlight3Title: pickStr(s.highlight3Title, d.highlight3Title, 160),
    highlight3Text: pickStr(s.highlight3Text, d.highlight3Text, 400),
    visionTitle: pickStr(s.visionTitle, d.visionTitle, 120),
    visionText: pickStr(s.visionText, d.visionText, 1200),
    missionTitle: pickStr(s.missionTitle, d.missionTitle, 120),
    missionText: pickStr(s.missionText, d.missionText, 1200),
    coreValuesEyebrow: pickStr(s.coreValuesEyebrow, d.coreValuesEyebrow, 120),
    coreValuesTitle: pickStr(s.coreValuesTitle, d.coreValuesTitle, 160),
    coreValues: normalizeSpecialities(s.coreValues, d.coreValues),
    testSheetTitle: pickStr(s.testSheetTitle, d.testSheetTitle, 160),
    testSheetMeta: pickStr(s.testSheetMeta, d.testSheetMeta, 300),
    visitEyebrow: pickStr(s.visitEyebrow, d.visitEyebrow, 120),
    visitSuffix: pickStr(s.visitSuffix, d.visitSuffix, 120),
  };
}

export function normalizeContactContent(
  raw: Partial<ContactContent> | null | undefined
): ContactContent {
  const s = raw || {};
  const d = DEFAULT_CONTACT_CONTENT;
  return {
    eyebrow: pickStr(s.eyebrow, d.eyebrow, 120),
    heading: pickStr(s.heading, d.heading, 200),
    intro: pickStr(s.intro, d.intro, 800),
    businessName: pickStr(s.businessName, d.businessName, 160),
    registrationLine: pickStr(s.registrationLine, d.registrationLine, 160),
    owner: pickStr(s.owner, d.owner, 160),
    gstin: pickStr(s.gstin, d.gstin, 100),
    addressTitle: pickStr(s.addressTitle, d.addressTitle, 120),
    addressLines: pickStrList(s.addressLines, d.addressLines, 8, 200),
    phonesTitle: pickStr(s.phonesTitle, d.phonesTitle, 120),
    phones: pickStrList(s.phones, d.phones, 10, 40),
    emailTitle: pickStr(s.emailTitle, d.emailTitle, 120),
    email: pickStr(s.email, d.email, 254),
    deliveryLine: pickStr(s.deliveryLine, d.deliveryLine, 200),
    socialHandle: pickStr(s.socialHandle, d.socialHandle, 200),
    formTitle: pickStr(s.formTitle, d.formTitle, 120),
    formNote: pickStr(s.formNote, d.formNote, 300),
  };
}

export function normalizeOffersContent(
  raw: Partial<OffersContent> | null | undefined
): OffersContent {
  const s = raw || {};
  const d = DEFAULT_OFFERS_CONTENT;
  return {
    eyebrow: pickStr(s.eyebrow, d.eyebrow, 120),
    heading: pickStr(s.heading, d.heading, 200),
    intro: pickStr(s.intro, d.intro, 800),
    closingLine: pickStr(s.closingLine, d.closingLine, 240),
    closingPrimaryCta: pickStr(s.closingPrimaryCta, d.closingPrimaryCta, 80),
    closingSecondaryCta: pickStr(s.closingSecondaryCta, d.closingSecondaryCta, 80),
  };
}

export function normalizeContentBundle(
  raw: Partial<{
    home: Partial<HomeContent>;
    about: Partial<AboutContent>;
    contact: Partial<ContactContent>;
    offers: Partial<OffersContent>;
  }> | null | undefined
): SiteContentBundle {
  const src = raw || {};
  return {
    home: normalizeHomeContent(src.home),
    about: normalizeAboutContent(src.about),
    contact: normalizeContactContent(src.contact),
    offers: normalizeOffersContent(src.offers),
  };
}

export function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : 0;
  }
  if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    const sec = typeof obj.seconds === 'number' ? obj.seconds : obj._seconds;
    if (typeof sec === 'number' && Number.isFinite(sec)) return sec * 1000;
  }
  return 0;
}

export function normalizeEnquiryItem(raw: Partial<EnquiryItem> & { id?: string }): EnquiryItem {
  const status: EnquiryStatus = ENQUIRY_STATUSES.includes(raw.status as EnquiryStatus)
    ? (raw.status as EnquiryStatus)
    : 'new';
  return {
    id: String(raw.id || '').trim(),
    name: String(raw.name || '').trim(),
    mobile: String(raw.mobile || '').trim(),
    email: String(raw.email || '').trim(),
    cityState: String(raw.cityState || '').trim(),
    pinCode: String(raw.pinCode || '').trim(),
    pcConfig: String(raw.pcConfig || '').trim(),
    budget: String(raw.budget || '').trim(),
    message: String(raw.message || '').trim(),
    source: String(raw.source || 'contact form').trim() || 'contact form',
    status,
    note: String(raw.note || '').trim(),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function normalizeIndianMobile(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits;
}

export function preparePublicEnquiryPayload(raw: {
  name: string;
  mobile: string;
  email?: string;
  cityState?: string;
  pinCode?: string;
  pcConfig?: string;
  budget?: string;
  message?: string;
}): {
  ok: boolean;
  error?: string;
  payload?: Record<string, unknown>;
} {
  const name = String(raw.name || '').trim().slice(0, 200);
  const mobile = normalizeIndianMobile(raw.mobile);

  if (name.length < 1) {
    return { ok: false, error: 'Full name is required.' };
  }
  if (!/^[6-9][0-9]{9}$/.test(mobile)) {
    return { ok: false, error: 'Mobile must be 10 digits starting with 6 to 9.' };
  }

  const payload: Record<string, unknown> = {
    name,
    mobile,
    source: 'contact form',
    status: 'new',
  };

  const optionals: [string, string | undefined][] = [
    ['email', raw.email],
    ['cityState', raw.cityState],
    ['pinCode', raw.pinCode],
    ['pcConfig', raw.pcConfig],
    ['budget', raw.budget],
    ['message', raw.message],
  ];
  for (const [key, val] of optionals) {
    const cleaned = String(val || '').trim().slice(0, 1999);
    if (cleaned) {
      payload[key] = cleaned;
    }
  }

  return { ok: true, payload };
}

export interface EnquiryDashboardMetrics {
  todayCount: number;
  weekCount: number;
  needsFollowUpCount: number;
  newCount: number;
  latest: EnquiryItem[];
}

export function computeEnquiryMetrics(
  enquiries: EnquiryItem[],
  nowMs = Date.now()
): EnquiryDashboardMetrics {
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const weekStartMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const followUpCutoffMs = nowMs - 2 * 24 * 60 * 60 * 1000;

  let todayCount = 0;
  let weekCount = 0;
  let needsFollowUpCount = 0;
  let newCount = 0;

  const sorted = enquiries
    .slice()
    .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

  for (const item of sorted) {
    const ts = toTimestampMs(item.createdAt);
    if (item.status === 'new') {
      newCount += 1;
      if (ts > 0 && ts >= todayStartMs) todayCount += 1;
      if (ts > 0 && ts >= weekStartMs) weekCount += 1;
      if (ts > 0 && ts <= followUpCutoffMs) needsFollowUpCount += 1;
    }
  }

  return {
    todayCount,
    weekCount,
    needsFollowUpCount,
    newCount,
    latest: sorted.slice(0, 5),
  };
}

export function exportEnquiriesCsv(enquiries: EnquiryItem[]): string {
  const headers = [
    'Date',
    'Name',
    'Mobile',
    'Email',
    'City & State',
    'PIN Code',
    'Required PC Configuration',
    'Budget',
    'Message',
    'Source',
    'Status',
    'Internal Note',
  ];
  const rows = enquiries.map((e) => {
    const ms = toTimestampMs(e.createdAt);
    const dateStr = ms ? new Date(ms).toISOString() : '';
    return [
      dateStr,
      e.name,
      e.mobile,
      e.email || '',
      e.cityState || '',
      e.pinCode || '',
      e.pcConfig || '',
      e.budget || '',
      e.message || '',
      e.source || 'contact form',
      e.status || 'new',
      e.note || '',
    ].map(escapeCsvCell).join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function buildWhatsAppReplyUrl(mobile: string, customerName: string): string {
  const digits = normalizeIndianMobile(mobile);
  const waTarget = digits.length === 10 ? `91${digits}` : String(mobile || '').replace(/\D/g, '');
  const text = `Hello ${String(customerName || '').trim() || 'there'}, this is Computer Galaxy about your enquiry.`;
  return `https://wa.me/${encodeURIComponent(waTarget)}?text=${encodeURIComponent(text)}`;
}

export interface BackupPreviewSummary {
  valid: boolean;
  error?: string;
  exportedAt?: string;
  store?: string;
  products: CatalogItem[];
  builderParts: CatalogItem[];
  categories: CategoryItem[];
  offers: OfferItem[];
  banners: BannerItem[];
  content: Partial<SiteContentBundle>;
  settings: SiteSettings | null;
  enquiries: EnquiryItem[];
}

export function parseAndValidateBackupJson(jsonText: string): BackupPreviewSummary {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonText) as Record<string, unknown>;
  } catch {
    return {
      valid: false,
      error: 'The selected file is not valid JSON.',
      products: [],
      builderParts: [],
      categories: [],
      offers: [],
      banners: [],
      content: {},
      settings: null,
      enquiries: [],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      error: 'Backup JSON must be an object.',
      products: [],
      builderParts: [],
      categories: [],
      offers: [],
      banners: [],
      content: {},
      settings: null,
      enquiries: [],
    };
  }

  const productsRaw = Array.isArray(parsed.products) ? parsed.products : [];
  const partsRaw = Array.isArray(parsed.builderParts) ? parsed.builderParts : [];
  const categoriesRaw = Array.isArray(parsed.categories) ? parsed.categories : [];
  const offersRaw = Array.isArray(parsed.offers) ? parsed.offers : [];
  const bannersRaw = Array.isArray(parsed.banners) ? parsed.banners : [];
  const enquiriesRaw = Array.isArray(parsed.enquiries) ? parsed.enquiries : [];

  const products = productsRaw
    .map((p) => normalizeCatalogItem(p as Partial<CatalogItem>))
    .filter((p) => Boolean(p.id && p.name));
  const builderParts = partsRaw
    .map((p) => normalizeCatalogItem(p as Partial<CatalogItem>))
    .filter((p) => Boolean(p.id && p.name));
  const categories = categoriesRaw
    .map((c, idx) => normalizeCategoryItem(c as Partial<CategoryItem>, idx))
    .filter((c) => Boolean(c.id && c.name && c.slug));
  const offers = offersRaw
    .map((o, idx) => normalizeOfferItem(o as Partial<OfferItem>, idx))
    .filter((o) => Boolean(o.id && o.title));
  const banners = bannersRaw
    .map((b, idx) => normalizeBannerItem(b as Partial<BannerItem>, idx))
    .filter((b) => Boolean(b.id && b.title && b.desktopImg));
  const enquiries = enquiriesRaw
    .map((e) => normalizeEnquiryItem(e as Partial<EnquiryItem>))
    .filter((e) => Boolean(e.name && e.mobile));

  const content: Partial<SiteContentBundle> = {};
  if (parsed.content && typeof parsed.content === 'object' && !Array.isArray(parsed.content)) {
    const c = parsed.content as Record<string, unknown>;
    if (c.home && typeof c.home === 'object') {
      content.home = normalizeHomeContent(c.home as Partial<HomeContent>);
    }
    if (c.about && typeof c.about === 'object') {
      content.about = normalizeAboutContent(c.about as Partial<AboutContent>);
    }
    if (c.contact && typeof c.contact === 'object') {
      content.contact = normalizeContactContent(c.contact as Partial<ContactContent>);
    }
    if (c.offers && typeof c.offers === 'object') {
      content.offers = normalizeOffersContent(c.offers as Partial<OffersContent>);
    }
  }

  const settings =
    parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
      ? normalizeSiteSettings(parsed.settings as Partial<SiteSettings>)
      : null;

  const totalFound =
    products.length +
    builderParts.length +
    categories.length +
    offers.length +
    banners.length +
    Object.keys(content).length +
    (settings ? 1 : 0) +
    enquiries.length;

  if (totalFound === 0) {
    return {
      valid: false,
      error:
        'No valid products, builder parts, categories, offers, banners, site content, settings, or enquiries were found in this backup.',
      products: [],
      builderParts: [],
      categories: [],
      offers: [],
      banners: [],
      content: {},
      settings: null,
      enquiries: [],
    };
  }

  return {
    valid: true,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
    store: typeof parsed.store === 'string' ? parsed.store : undefined,
    products: products.map((p) => normalizeCatalogItem(prepareFirestorePayload(p, 'products'))),
    builderParts: builderParts.map((p) =>
      normalizeCatalogItem(prepareFirestorePayload(p, 'builderParts'))
    ),
    categories,
    offers,
    banners,
    content,
    settings,
    enquiries,
  };
}

export function isEnquiryCooldownActive(
  lastSubmitAtMs: number | null | undefined,
  nowMs = Date.now(),
  cooldownMs = 30000
): { blocked: boolean; remainingSeconds: number } {
  if (!lastSubmitAtMs || !Number.isFinite(lastSubmitAtMs)) {
    return { blocked: false, remainingSeconds: 0 };
  }
  const elapsed = nowMs - lastSubmitAtMs;
  if (elapsed >= 0 && elapsed < cooldownMs) {
    return {
      blocked: true,
      remainingSeconds: Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000)),
    };
  }
  return { blocked: false, remainingSeconds: 0 };
}
