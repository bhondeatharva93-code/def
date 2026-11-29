import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, testConnection } from '../config/firebase';
import {
  CatalogItem,
  CategoryItem,
  DEFAULT_CATEGORIES,
  mergeCategoriesForStorefront,
  mergeCatalogForStorefront,
  normalizeCatalogItem,
  normalizeCategoryItem,
} from './catalogHelpers';
import { SEED_ALL_ITEMS } from './seedCatalog';
import {
  BannerItem,
  DEFAULT_BANNERS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  OfferItem,
  SiteContentBundle,
  SiteSettings,
} from './siteDefaults';
import {
  filterLiveBannersForStorefront,
  mergeOffersForStorefront,
  normalizeBannerItem,
  normalizeContentBundle,
  normalizeOfferItem,
  normalizeSiteSettings,
  preparePublicEnquiryPayload,
} from './siteHelpers';

export const CACHE_STORAGE_KEY = 'cg.catalog.cache.v1';
export const SITE_CACHE_STORAGE_KEY = 'cg.site.cache.v1';
export const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

export interface PublicCatalogResult {
  products: CatalogItem[];
  builderParts: CatalogItem[];
  usedFallback: boolean;
  fromCache: boolean;
  fetchedAt: number;
}

export interface PublicSiteDataResult {
  categories: CategoryItem[];
  offers: OfferItem[];
  banners: BannerItem[];
  content: SiteContentBundle;
  settings: SiteSettings;
  usedFallbackCategories: boolean;
  usedFallbackOffers: boolean;
  fromCache: boolean;
  fetchedAt: number;
}

interface StoredCachePayload {
  fetchedAt: number;
  products: CatalogItem[];
  builderParts: CatalogItem[];
  usedFallback: boolean;
}

interface StoredSiteCachePayload {
  fetchedAt: number;
  categories?: CategoryItem[];
  offers: OfferItem[];
  banners?: BannerItem[];
  content: SiteContentBundle;
  settings: SiteSettings;
  usedFallbackCategories?: boolean;
  usedFallbackOffers: boolean;
}

let memoryCache: PublicCatalogResult | null = null;
let inflightPromise: Promise<PublicCatalogResult> | null = null;

let siteMemoryCache: PublicSiteDataResult | null = null;
let siteInflightPromise: Promise<PublicSiteDataResult> | null = null;

export function isCacheFresh(fetchedAt: number, now = Date.now()): boolean {
  return Number.isFinite(fetchedAt) && now - fetchedAt >= 0 && now - fetchedAt < CACHE_TTL_MS;
}

export function readCachedCatalog(now = Date.now()): PublicCatalogResult | null {
  if (memoryCache && isCacheFresh(memoryCache.fetchedAt, now)) {
    return { ...memoryCache, fromCache: true };
  }
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCachePayload;
    if (!parsed || !isCacheFresh(parsed.fetchedAt, now) || !Array.isArray(parsed.products)) {
      return null;
    }
    const hydrated: PublicCatalogResult = {
      products: parsed.products.map((i) => normalizeCatalogItem(i)),
      builderParts: (parsed.builderParts || []).map((i) => normalizeCatalogItem(i)),
      usedFallback: Boolean(parsed.usedFallback),
      fromCache: true,
      fetchedAt: parsed.fetchedAt,
    };
    memoryCache = hydrated;
    return hydrated;
  } catch {
    return null;
  }
}

export function writeCachedCatalog(result: PublicCatalogResult): void {
  memoryCache = result;
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: StoredCachePayload = {
      fetchedAt: result.fetchedAt,
      products: result.products,
      builderParts: result.builderParts,
      usedFallback: result.usedFallback,
    };
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function clearCatalogCache(): void {
  memoryCache = null;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(CACHE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function readCachedSiteData(now = Date.now()): PublicSiteDataResult | null {
  if (siteMemoryCache && isCacheFresh(siteMemoryCache.fetchedAt, now)) {
    return { ...siteMemoryCache, fromCache: true };
  }
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SITE_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSiteCachePayload;
    if (!parsed || !isCacheFresh(parsed.fetchedAt, now)) {
      return null;
    }
    const categoriesMerged = mergeCategoriesForStorefront(
      Array.isArray(parsed.categories) ? parsed.categories : [],
      DEFAULT_CATEGORIES
    );
    const offersMerged = mergeOffersForStorefront(
      Array.isArray(parsed.offers) ? parsed.offers : [],
      DEFAULT_OFFERS
    );
    const liveBanners = filterLiveBannersForStorefront(
      Array.isArray(parsed.banners) ? parsed.banners : DEFAULT_BANNERS,
      undefined,
      now,
      5
    );
    const hydrated: PublicSiteDataResult = {
      categories: categoriesMerged.categories,
      offers: offersMerged.offers,
      banners: liveBanners,
      content: normalizeContentBundle(parsed.content),
      settings: normalizeSiteSettings(parsed.settings),
      usedFallbackCategories:
        typeof parsed.usedFallbackCategories === 'boolean'
          ? parsed.usedFallbackCategories
          : categoriesMerged.usedFallback,
      usedFallbackOffers: Boolean(parsed.usedFallbackOffers),
      fromCache: true,
      fetchedAt: parsed.fetchedAt,
    };
    siteMemoryCache = hydrated;
    return hydrated;
  } catch {
    return null;
  }
}

export function writeCachedSiteData(result: PublicSiteDataResult): void {
  siteMemoryCache = result;
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: StoredSiteCachePayload = {
      fetchedAt: result.fetchedAt,
      categories: result.categories,
      offers: result.offers,
      banners: result.banners,
      content: result.content,
      settings: result.settings,
      usedFallbackCategories: result.usedFallbackCategories,
      usedFallbackOffers: result.usedFallbackOffers,
    };
    localStorage.setItem(SITE_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function clearSiteDataCache(): void {
  siteMemoryCache = null;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(SITE_CACHE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Single-fetch public catalog read (no live onSnapshot listeners on public pages).
 * Caches in memory and localStorage for 2 minutes and falls back cleanly to bundled sample data.
 */
export async function fetchPublicCatalog(
  forceRefresh = false,
  fallbackItems: CatalogItem[] = SEED_ALL_ITEMS
): Promise<PublicCatalogResult> {
  if (!forceRefresh) {
    const cached = readCachedCatalog();
    if (cached) return cached;
  }

  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      await testConnection();

      let remoteProducts: CatalogItem[] = [];
      let remoteParts: CatalogItem[] = [];

      try {
        const snap = await getDocs(collection(db, 'products'));
        remoteProducts = snap.docs.map((d) => normalizeCatalogItem({ ...d.data(), id: d.id }));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }

      try {
        const snap = await getDocs(collection(db, 'builderParts'));
        remoteParts = snap.docs.map((d) => normalizeCatalogItem({ ...d.data(), id: d.id }));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'builderParts');
      }

      const merged = mergeCatalogForStorefront(remoteProducts, remoteParts, fallbackItems);
      const result: PublicCatalogResult = {
        products: merged.products,
        builderParts: merged.builderParts,
        usedFallback: merged.usedFallback,
        fromCache: false,
        fetchedAt: Date.now(),
      };
      writeCachedCatalog(result);
      return result;
    } catch (err) {
      console.warn('[catalog] Falling back to bundled sample catalog:', err);
      const fallback = mergeCatalogForStorefront([], [], fallbackItems);
      const result: PublicCatalogResult = {
        products: fallback.products,
        builderParts: fallback.builderParts,
        usedFallback: true,
        fromCache: false,
        fetchedAt: Date.now(),
      };
      return result;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

/**
 * Single-fetch public site data read (offers, content/*, settings/site) with 2-minute cache
 * and per-field fallback to bundled defaults.
 */
export async function fetchPublicSiteData(
  forceRefresh = false
): Promise<PublicSiteDataResult> {
  if (!forceRefresh) {
    const cached = readCachedSiteData();
    if (cached) return cached;
  }

  if (siteInflightPromise && !forceRefresh) {
    return siteInflightPromise;
  }

  siteInflightPromise = (async () => {
    try {
      await testConnection();

      const [
        categoriesSnap,
        offersSnap,
        bannersSnap,
        homeSnap,
        aboutSnap,
        contactSnap,
        offersPageSnap,
        siteSettingsSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'categories')).catch(() => null),
        getDocs(collection(db, 'offers')).catch(() => null),
        getDocs(query(collection(db, 'banners'), where('enabled', '==', true))).catch(() => null),
        getDoc(doc(db, 'content', 'home')).catch(() => null),
        getDoc(doc(db, 'content', 'about')).catch(() => null),
        getDoc(doc(db, 'content', 'contact')).catch(() => null),
        getDoc(doc(db, 'content', 'offers')).catch(() => null),
        getDoc(doc(db, 'settings', 'site')).catch(() => null),
      ]);

      const remoteCategories: CategoryItem[] = categoriesSnap
        ? categoriesSnap.docs.map((d, idx) =>
            normalizeCategoryItem({ ...(d.data() as Partial<CategoryItem>), id: d.id }, idx)
          )
        : [];
      const mergedCategories = mergeCategoriesForStorefront(remoteCategories, DEFAULT_CATEGORIES);

      const remoteOffers: OfferItem[] = offersSnap
        ? offersSnap.docs.map((d, idx) =>
            normalizeOfferItem({ ...(d.data() as Partial<OfferItem>), id: d.id }, idx)
          )
        : [];
      const mergedOffers = mergeOffersForStorefront(remoteOffers, DEFAULT_OFFERS);

      const rawBanners: BannerItem[] = bannersSnap
        ? bannersSnap.docs.map((d, idx) =>
            normalizeBannerItem({ ...(d.data() as Partial<BannerItem>), id: d.id }, idx)
          )
        : [];
      const liveBanners = filterLiveBannersForStorefront(rawBanners, undefined, Date.now(), 5);

      const content = normalizeContentBundle({
        home: homeSnap && homeSnap.exists() ? (homeSnap.data() as SiteContentBundle['home']) : {},
        about: aboutSnap && aboutSnap.exists() ? (aboutSnap.data() as SiteContentBundle['about']) : {},
        contact:
          contactSnap && contactSnap.exists()
            ? (contactSnap.data() as SiteContentBundle['contact'])
            : {},
        offers:
          offersPageSnap && offersPageSnap.exists()
            ? (offersPageSnap.data() as SiteContentBundle['offers'])
            : {},
      });

      const settings = normalizeSiteSettings(
        siteSettingsSnap && siteSettingsSnap.exists()
          ? (siteSettingsSnap.data() as Partial<SiteSettings>)
          : DEFAULT_SITE_SETTINGS
      );

      const result: PublicSiteDataResult = {
        categories: mergedCategories.categories,
        offers: mergedOffers.offers,
        banners: liveBanners,
        content,
        settings,
        usedFallbackCategories: mergedCategories.usedFallback,
        usedFallbackOffers: mergedOffers.usedFallback,
        fromCache: false,
        fetchedAt: Date.now(),
      };
      writeCachedSiteData(result);
      return result;
    } catch (err) {
      console.warn('[site-data] Falling back to bundled defaults:', err);
      const fallbackCategories = mergeCategoriesForStorefront([], DEFAULT_CATEGORIES);
      const fallbackOffers = mergeOffersForStorefront([], DEFAULT_OFFERS);
      return {
        categories: fallbackCategories.categories,
        offers: fallbackOffers.offers,
        banners: filterLiveBannersForStorefront(DEFAULT_BANNERS, undefined, Date.now(), 5),
        content: normalizeContentBundle(DEFAULT_SITE_CONTENT),
        settings: normalizeSiteSettings(DEFAULT_SITE_SETTINGS),
        usedFallbackCategories: true,
        usedFallbackOffers: true,
        fromCache: false,
        fetchedAt: Date.now(),
      };
    } finally {
      siteInflightPromise = null;
    }
  })();

  return siteInflightPromise;
}

/**
 * Public visitor submission of Contact Form enquiry into Firestore `enquiries` collection.
 */
export async function submitPublicEnquiry(input: {
  name: string;
  mobile: string;
  email?: string;
  cityState?: string;
  pinCode?: string;
  pcConfig?: string;
  budget?: string;
  message?: string;
}): Promise<{ id: string }> {
  const prep = preparePublicEnquiryPayload(input);
  if (!prep.ok || !prep.payload) {
    throw new Error(prep.error || 'Invalid enquiry details.');
  }

  const ref = await addDoc(collection(db, 'enquiries'), {
    ...prep.payload,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id };
}
