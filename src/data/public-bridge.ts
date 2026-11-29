import {
  clearCatalogCache,
  clearSiteDataCache,
  fetchPublicCatalog,
  fetchPublicSiteData,
  PublicSiteDataResult,
  readCachedCatalog,
  readCachedSiteData,
  submitPublicEnquiry,
} from './api';
import {
  CatalogItem,
  buildCatalogSearchText,
  normalizeCatalogItem,
} from './catalogHelpers';
import {
  BannerItem,
  DEFAULT_BANNERS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  OfferItem,
  SeoPageKey,
  SiteContentBundle,
  SiteSettings,
} from './siteDefaults';
import {
  extractYoutubeIdFromUrl,
  filterLiveBannersForStorefront,
  mergeOffersForStorefront,
  normalizeContentBundle,
  normalizeSiteSettings,
} from './siteHelpers';

interface PcsSitePayload {
  settings: SiteSettings;
  content: SiteContentBundle;
  offers: OfferItem[];
  banners: BannerItem[];
}

interface PcsGlobal {
  products: CatalogItem[];
  _seedProducts?: CatalogItem[];
  _builderParts?: CatalogItem[];
  byId: Record<string, CatalogItem>;
  catById: Record<string, { id: string; label: string; group: string; icon: string; kw: string }>;
  useById: Record<string, { id: string; label: string; hue: string; text: string; icon: string; blurb: string }>;
  brands: string[];
  WHATSAPP_NUMBER?: string;
  contact?: {
    whatsappNumber: string;
    phones: string[];
    email: string;
    mapsQuery: string;
    mapsEmbedUrl: string;
  };
  videoConfig?: {
    ENABLED: boolean;
    YOUTUBE_URL: string;
    YOUTUBE_ID: string;
    PREVIEW_START_SECONDS: number;
    PREVIEW_SECONDS: number;
    PLAYER_MAX_WIDTH: number;
    SHOW_ONCE_PER_SESSION: boolean;
  };
  config?: Record<string, unknown>;
  offers?: OfferItem[];
  banners?: BannerItem[];
  site?: PcsSitePayload;
  store?: {
    reload?: () => void;
  };
  api?: {
    fetchCatalog: typeof fetchPublicCatalog;
    fetchSiteData: typeof fetchPublicSiteData;
    submitEnquiry: typeof submitPublicEnquiry;
    clearCache: () => void;
    getBuilderParts: () => CatalogItem[];
  };
  applySeo?: (pageKey: SeoPageKey, overrideTitle?: string, overrideDesc?: string) => void;
  catalogReady?: Promise<void>;
  siteReady?: Promise<void>;
  onCatalogUpdate?: (cb: () => void) => void;
  onSiteUpdate?: (cb: (site: PcsSitePayload) => void) => void;
  _catalogListeners?: Array<() => void>;
  _siteListeners?: Array<(site: PcsSitePayload) => void>;
  _currentPageKey?: SeoPageKey;
}

declare global {
  interface Window {
    PCS: PcsGlobal;
  }
}

(function bootstrapPublicDataBridge() {
  if (typeof window === 'undefined' || !window.PCS) return;
  const PCS = window.PCS;

  // Snapshot original bundled sample data once before any hydration mutates PCS.products
  if (!PCS._seedProducts) {
    PCS._seedProducts = (PCS.products || []).map((p) => normalizeCatalogItem(p));
  }

  const listeners: Array<() => void> = (PCS._catalogListeners = PCS._catalogListeners || []);
  const siteListeners: Array<(site: PcsSitePayload) => void> = (PCS._siteListeners =
    PCS._siteListeners || []);

  // Ensure initial PCS.site exists with bundled defaults before async fetch completes
  if (!PCS.site) {
    PCS.site = {
      settings: normalizeSiteSettings(DEFAULT_SITE_SETTINGS),
      content: normalizeContentBundle(DEFAULT_SITE_CONTENT),
      offers: mergeOffersForStorefront([], DEFAULT_OFFERS).offers,
      banners: DEFAULT_BANNERS.slice(),
    };
  }
  if (!PCS.banners) {
    PCS.banners = PCS.site.banners || [];
  }

  function applySeo(
    pageKey: SeoPageKey,
    overrideTitle?: string,
    overrideDesc?: string
  ): void {
    if (typeof document === 'undefined') return;
    PCS._currentPageKey = pageKey;
    const settings = PCS.site?.settings || DEFAULT_SITE_SETTINGS;
    const entry = settings.seo?.[pageKey];
    const title = overrideTitle || entry?.title;
    const desc = overrideDesc || entry?.description;

    if (title) {
      document.title = title;
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', title);
    }
    if (desc) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', desc);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', desc);
    }
  }

  function applySiteToPcs(siteData: PublicSiteDataResult | PcsSitePayload): void {
    const settings = normalizeSiteSettings(siteData.settings);
    const content = normalizeContentBundle(siteData.content);
    const offers = mergeOffersForStorefront(siteData.offers || [], DEFAULT_OFFERS).offers;
    const banners = filterLiveBannersForStorefront(siteData.banners || [], undefined, Date.now(), 5);

    PCS.site = { settings, content, offers, banners };
    PCS.offers = offers;
    PCS.banners = banners;

    // Sync WhatsApp & Contact objects in-place so existing references update automatically
    PCS.WHATSAPP_NUMBER = settings.whatsappNumber;
    if (!PCS.contact) {
      PCS.contact = {
        whatsappNumber: settings.whatsappNumber,
        phones: settings.phones.slice(),
        email: settings.email,
        mapsQuery: settings.mapsQuery,
        mapsEmbedUrl: settings.mapsEmbedUrl,
      };
    } else {
      PCS.contact.whatsappNumber = settings.whatsappNumber;
      PCS.contact.phones = content.contact.phones.length ? content.contact.phones.slice() : settings.phones.slice();
      PCS.contact.email = content.contact.email || settings.email;
      PCS.contact.mapsQuery = settings.mapsQuery;
      PCS.contact.mapsEmbedUrl = settings.mapsEmbedUrl;
    }

    // Sync PCS.config in-place so ui.js / home.js / about.js / build.js / cart.js read live values
    if (PCS.config && typeof PCS.config === 'object') {
      const firstPhone = settings.phones[0] || '+91 7014443922';
      const telDigits = firstPhone.replace(/[^\d+]/g, '');
      const tickerParts = content.home.announcementBar
        .split(/\s*[·|]\s*/)
        .map((s) => s.trim())
        .filter(Boolean);

      PCS.config.name = settings.brandName;
      PCS.config.tagline = settings.tagline;
      PCS.config.whatsapp = settings.whatsappNumber;
      PCS.config.phone = firstPhone;
      PCS.config.phoneTel = telDigits || `+${settings.whatsappNumber}`;
      PCS.config.email = settings.email;
      PCS.config.address = settings.footerAddressLines.slice();
      PCS.config.hours = settings.hours;
      PCS.config.mapsUrl = `https://www.google.com/maps?q=${encodeURIComponent(settings.mapsQuery)}`;
      PCS.config.tickerText = content.home.announcementBar;
      PCS.config.ticker = tickerParts.length ? tickerParts : [content.home.announcementBar];
      PCS.config.specialities = content.home.specialities;
      PCS.config.steps = content.home.steps;
      PCS.config.faq = content.home.faq;
      PCS.config.coreValues = content.about.coreValues;
    }

    // Sync YouTube popup configuration
    const ytId = extractYoutubeIdFromUrl(settings.youtubeUrl);
    if (!PCS.videoConfig) {
      PCS.videoConfig = {
        ENABLED: settings.introVideoEnabled,
        YOUTUBE_URL: settings.youtubeUrl,
        YOUTUBE_ID: ytId,
        PREVIEW_START_SECONDS: settings.previewStartSeconds,
        PREVIEW_SECONDS: settings.previewSeconds,
        PLAYER_MAX_WIDTH: 800,
        SHOW_ONCE_PER_SESSION: settings.showOncePerSession,
      };
    } else {
      PCS.videoConfig.ENABLED = settings.introVideoEnabled;
      PCS.videoConfig.YOUTUBE_URL = settings.youtubeUrl;
      PCS.videoConfig.YOUTUBE_ID = ytId;
      PCS.videoConfig.PREVIEW_START_SECONDS = settings.previewStartSeconds;
      PCS.videoConfig.PREVIEW_SECONDS = settings.previewSeconds;
      PCS.videoConfig.SHOW_ONCE_PER_SESSION = settings.showOncePerSession;
    }

    if (PCS._currentPageKey) {
      applySeo(PCS._currentPageKey);
    }
  }

  function applyCatalogToPcs(products: CatalogItem[], builderParts: CatalogItem[]): void {
    // Mutate PCS.products in-place so existing closures (e.g. assistant-brain.js) see live items
    PCS.products.length = 0;
    products.forEach((raw) => {
      const item = normalizeCatalogItem(raw);
      item._hay = buildCatalogSearchText(item);
      PCS.products.push(item);
    });

    // Mutate PCS.byId in-place so compat.js / build.js / store.js references stay synchronized
    Object.keys(PCS.byId).forEach((k) => {
      delete PCS.byId[k];
    });
    PCS.products.forEach((p) => {
      PCS.byId[p.id] = p;
    });

    PCS._builderParts = builderParts.map((b) => normalizeCatalogItem(b));
    PCS._builderParts.forEach((b) => {
      if (!PCS.byId[b.id]) PCS.byId[b.id] = b;
    });

    PCS.brands = Object.keys(
      PCS.products.reduce<Record<string, number>>((acc, p) => {
        if (p.brand) acc[p.brand] = 1;
        return acc;
      }, {})
    ).sort();

    if (PCS.store && typeof PCS.store.reload === 'function') {
      PCS.store.reload();
    }
  }

  function notifyListeners(): void {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('[catalog-listener]', err);
      }
    });
  }

  function notifySiteListeners(): void {
    const site = PCS.site!;
    siteListeners.forEach((fn) => {
      try {
        fn(site);
      } catch (err) {
        console.error('[site-listener]', err);
      }
    });
  }

  PCS.applySeo = applySeo;

  PCS.onCatalogUpdate = (cb: () => void) => {
    if (typeof cb === 'function') {
      listeners.push(cb);
    }
  };

  PCS.onSiteUpdate = (cb: (site: PcsSitePayload) => void) => {
    if (typeof cb === 'function') {
      siteListeners.push(cb);
    }
  };

  PCS.api = {
    fetchCatalog: (forceRefresh = false) =>
      fetchPublicCatalog(forceRefresh, PCS._seedProducts || []),
    fetchSiteData: (forceRefresh = false) => fetchPublicSiteData(forceRefresh),
    submitEnquiry: submitPublicEnquiry,
    clearCache: () => {
      clearCatalogCache();
      clearSiteDataCache();
    },
    getBuilderParts: () => PCS._builderParts || [],
  };

  // Synchronous hydration if 2-minute cache is already fresh in localStorage
  const cachedCatalog = readCachedCatalog();
  if (cachedCatalog && cachedCatalog.products.length) {
    applyCatalogToPcs(cachedCatalog.products, cachedCatalog.builderParts);
  }

  const cachedSite = readCachedSiteData();
  if (cachedSite) {
    applySiteToPcs(cachedSite);
  }

  // Asynchronous single-fetch refresh from Firestore (respecting 2-minute cache TTL)
  PCS.catalogReady = fetchPublicCatalog(false, PCS._seedProducts || [])
    .then((res) => {
      if (!res.fromCache && res.products.length) {
        applyCatalogToPcs(res.products, res.builderParts);
        notifyListeners();
      }
    })
    .catch((err) => {
      console.warn('[catalog] Using fallback catalog:', err);
    });

  PCS.siteReady = fetchPublicSiteData(false)
    .then((res) => {
      if (!res.fromCache) {
        applySiteToPcs(res);
        notifySiteListeners();
      }
    })
    .catch((err) => {
      console.warn('[site-data] Using fallback site defaults:', err);
    });
})();
