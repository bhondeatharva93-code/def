import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OWNER_EMAILS,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../config/firebase';
import { clearCatalogCache, clearSiteDataCache } from './api';
import {
  BUILTIN_OTHER_SLUG,
  CatalogItem,
  CategoryItem,
  DEFAULT_CATEGORIES,
  chunkArray,
  normalizeCatalogItem,
  normalizeCategoryItem,
  prepareCategoryPayload,
  prepareFirestorePayload,
} from './catalogHelpers';
import { SEED_BUILDER_PARTS, SEED_STOREFRONT_PRODUCTS } from './seedCatalog';
import {
  BannerItem,
  DEFAULT_BANNERS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  EnquiryItem,
  EnquiryStatus,
  OfferItem,
  SiteContentBundle,
  SiteSettings,
} from './siteDefaults';
import {
  BackupPreviewSummary,
  extractYoutubeIdFromUrl,
  normalizeAboutContent,
  normalizeBannerItem,
  normalizeContactContent,
  normalizeContentBundle,
  normalizeEnquiryItem,
  normalizeHomeContent,
  normalizeOfferItem,
  normalizeOffersContent,
  normalizeSiteSettings,
  prepareBannerPayload,
  prepareOfferPayload,
  prepareSiteSettingsPayload,
  toTimestampMs,
} from './siteHelpers';

export interface AdminUserRecord {
  email: string;
  role: 'owner' | 'editor';
  displayName?: string;
  addedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminSession {
  user: User;
  admin: AdminUserRecord;
}

export const UNAUTHORIZED_ADMIN_MESSAGE =
  'This Google account is not allowed to use the admin panel.';

const pendingAdminChecks = new Map<string, Promise<AdminUserRecord | null>>();

function formatAuthCheckError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string | null };
    if (parsed && parsed.error) {
      return parsed.path
        ? `Permission check failed (${parsed.path}): ${parsed.error}`
        : `Permission check failed: ${parsed.error}`;
    }
  } catch {
    // Plain error string
  }
  return raw || 'Could not verify admin permissions.';
}

async function runVerifyOrBootstrapAdmin(user: User): Promise<AdminUserRecord | null> {
  const rawEmail = (user.email || '').trim().toLowerCase();
  if (!rawEmail) {
    return null;
  }
  if (!user.emailVerified) {
    throw new Error('Your Google account email address is not verified.');
  }

  const adminPath = `admins/${rawEmail}`;
  const adminRef = doc(db, 'admins', rawEmail);

  try {
    const snap = await getDoc(adminRef);
    if (snap.exists()) {
      const data = (snap.data() || {}) as Partial<AdminUserRecord>;
      return {
        email: rawEmail,
        role: data.role === 'owner' ? 'owner' : 'editor',
        displayName:
          typeof data.displayName === 'string' && data.displayName
            ? data.displayName
            : user.displayName || '',
        addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    }

    if (OWNER_EMAILS.includes(rawEmail)) {
      const record: AdminUserRecord = {
        email: rawEmail,
        role: 'owner',
        displayName: (user.displayName || 'Computer Galaxy Owner').slice(0, 120),
        addedBy: rawEmail,
      };
      try {
        await setDoc(adminRef, {
          ...record,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (writeErr) {
        // In case another concurrent sign-in created the record moments earlier, re-read once
        try {
          const retrySnap = await getDoc(adminRef);
          if (retrySnap.exists()) {
            const retryData = (retrySnap.data() || {}) as Partial<AdminUserRecord>;
            return {
              email: rawEmail,
              role: retryData.role === 'owner' ? 'owner' : 'editor',
              displayName:
                typeof retryData.displayName === 'string' && retryData.displayName
                  ? retryData.displayName
                  : record.displayName,
              addedBy: typeof retryData.addedBy === 'string' ? retryData.addedBy : rawEmail,
              createdAt: retryData.createdAt,
              updatedAt: retryData.updatedAt,
            };
          }
        } catch {
          // Fall through to report the original create error
        }
        handleFirestoreError(writeErr, OperationType.CREATE, adminPath);
      }
      return record;
    }

    return null;
  } catch (err) {
    // Expected permission error if a non-admin signs in and tries reading admins/{theirEmail}
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, adminPath);
  }
}

export async function verifyOrBootstrapAdmin(user: User): Promise<AdminUserRecord | null> {
  const key = (user.email || user.uid || '').trim().toLowerCase();
  if (!key) return null;
  const inflight = pendingAdminChecks.get(key);
  if (inflight) {
    return inflight;
  }
  const promise = runVerifyOrBootstrapAdmin(user).finally(() => {
    pendingAdminChecks.delete(key);
  });
  pendingAdminChecks.set(key, promise);
  return promise;
}

export async function signInAdminWithGoogle(): Promise<AdminSession> {
  await testConnection();
  const cred = await signInWithPopup(auth, googleProvider);
  const admin = await verifyOrBootstrapAdmin(cred.user);
  if (!admin) {
    await signOut(auth).catch(() => {});
    throw new Error(UNAUTHORIZED_ADMIN_MESSAGE);
  }
  return { user: cred.user, admin };
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function subscribeAdminAuth(
  onSession: (session: AdminSession | null, authError?: string) => void,
  onCheckingChange?: (checking: boolean) => void
): () => void {
  let pendingRejectionError = '';
  let activeCheckId = 0;

  return onAuthStateChanged(auth, async (user) => {
    const checkId = ++activeCheckId;
    if (!user) {
      onCheckingChange?.(false);
      const errToPreserve = pendingRejectionError;
      pendingRejectionError = '';
      onSession(null, errToPreserve || undefined);
      return;
    }

    onCheckingChange?.(true);
    try {
      const admin = await verifyOrBootstrapAdmin(user);
      if (checkId !== activeCheckId) return;
      if (!admin) {
        pendingRejectionError = UNAUTHORIZED_ADMIN_MESSAGE;
        onSession(null, UNAUTHORIZED_ADMIN_MESSAGE);
        await signOut(auth).catch(() => {});
        return;
      }
      pendingRejectionError = '';
      onSession({ user, admin });
    } catch (err) {
      if (checkId !== activeCheckId) return;
      console.error('[admin-auth]', err);
      const message = formatAuthCheckError(err);
      pendingRejectionError = message;
      onSession(null, message);
      await signOut(auth).catch(() => {});
    } finally {
      if (checkId === activeCheckId) {
        onCheckingChange?.(false);
      }
    }
  });
}

export async function fetchAllCollectionDocs(
  colName: 'products' | 'builderParts'
): Promise<CatalogItem[]> {
  try {
    const snap = await getDocs(collection(db, colName));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d) => normalizeCatalogItem({ ...(d.data() || {}), id: d.id }))
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          (a.name || '').localeCompare(b.name || '')
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

export async function saveCatalogDoc(
  colName: 'products' | 'builderParts',
  item: CatalogItem,
  existingCreatedAt?: unknown
): Promise<void> {
  const path = `${colName}/${item.id}`;
  const ref = doc(db, colName, item.id);
  const payload = prepareFirestorePayload(item, colName);

  try {
    let createdAtToKeep = existingCreatedAt;
    let isUpdate = Boolean(existingCreatedAt);

    if (!isUpdate) {
      const current = await getDoc(ref);
      if (current.exists()) {
        isUpdate = true;
        createdAtToKeep = current.data()?.createdAt;
      }
    }

    if (isUpdate) {
      await setDoc(ref, {
        ...payload,
        ...(createdAtToKeep ? { createdAt: createdAtToKeep } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    clearCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function quickUpdateCatalogField(
  colName: 'products' | 'builderParts',
  id: string,
  field: 'price' | 'stock' | 'visible',
  value: number | boolean
): Promise<void> {
  const path = `${colName}/${id}`;
  const ref = doc(db, colName, id);
  try {
    await updateDoc(ref, {
      [field]: value,
      updatedAt: serverTimestamp(),
    });
    clearCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function bulkUpdateCatalogField(
  colName: 'products' | 'builderParts',
  ids: string[],
  field: 'stock' | 'visible',
  value: boolean
): Promise<void> {
  if (!ids.length) return;
  try {
    const CHUNK = 400;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const batch = writeBatch(db);
      ids.slice(i, i + CHUNK).forEach((id) => {
        batch.update(doc(db, colName, id), {
          [field]: value,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    clearCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, colName);
  }
}

export async function deleteCatalogDocs(
  colName: 'products' | 'builderParts',
  ids: string[]
): Promise<void> {
  if (!ids.length) return;
  try {
    if (ids.length === 1) {
      await deleteDoc(doc(db, colName, ids[0]));
    } else {
      const CHUNK = 400;
      for (let i = 0; i < ids.length; i += CHUNK) {
        const batch = writeBatch(db);
        ids.slice(i, i + CHUNK).forEach((id) => {
          batch.delete(doc(db, colName, id));
        });
        await batch.commit();
      }
    }
    clearCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, colName);
  }
}

export async function importCatalogBatch(
  colName: 'products' | 'builderParts',
  items: CatalogItem[],
  existingMap: Map<string, CatalogItem>
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;

  try {
    const CHUNK = 350;
    for (let i = 0; i < items.length; i += CHUNK) {
      const batch = writeBatch(db);
      items.slice(i, i + CHUNK).forEach((item) => {
        const ref = doc(db, colName, item.id);
        const payload = prepareFirestorePayload(item, colName);
        const existing = existingMap.get(item.id);
        if (existing) {
          updated++;
          batch.set(ref, {
            ...payload,
            ...(existing.createdAt ? { createdAt: existing.createdAt } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          created++;
          batch.set(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }
    clearCatalogCache();
    return { created, updated };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, colName);
  }
}

/* ---------- Offers CRUD ---------- */
export async function fetchAllOffers(): Promise<OfferItem[]> {
  try {
    const snap = await getDocs(collection(db, 'offers'));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d, idx) => normalizeOfferItem({ ...(d.data() || {}), id: d.id }, idx))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'offers');
  }
}

export async function saveOffer(
  offer: OfferItem,
  existingCreatedAt?: unknown
): Promise<void> {
  const path = `offers/${offer.id}`;
  const ref = doc(db, 'offers', offer.id);
  const payload = prepareOfferPayload(offer);

  try {
    let createdAtToKeep = existingCreatedAt;
    let isUpdate = Boolean(existingCreatedAt);

    if (!isUpdate) {
      const current = await getDoc(ref);
      if (current.exists()) {
        isUpdate = true;
        createdAtToKeep = current.data()?.createdAt;
      }
    }

    if (isUpdate) {
      await setDoc(ref, {
        ...payload,
        ...(createdAtToKeep ? { createdAt: createdAtToKeep } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function reorderOffersBatch(orderedOffers: OfferItem[]): Promise<void> {
  if (!orderedOffers.length) return;
  try {
    const batch = writeBatch(db);
    orderedOffers.forEach((offer, idx) => {
      batch.update(doc(db, 'offers', offer.id), {
        order: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'offers');
  }
}

export async function toggleOfferVisibility(id: string, visible: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'offers', id), {
      visible,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `offers/${id}`);
  }
}

export async function deleteOffer(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'offers', id));
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `offers/${id}`);
  }
}

/* ---------- Promotional Banners CRUD ---------- */
export async function fetchAllBanners(): Promise<BannerItem[]> {
  try {
    const snap = await getDocs(collection(db, 'banners'));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d, idx) => normalizeBannerItem({ ...(d.data() || {}), id: d.id }, idx))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'banners');
  }
}

export async function saveBanner(
  banner: BannerItem,
  existingCreatedAt?: unknown
): Promise<void> {
  const path = `banners/${banner.id}`;
  const ref = doc(db, 'banners', banner.id);
  const payload = prepareBannerPayload(banner);

  try {
    let createdAtToKeep = existingCreatedAt;
    let isUpdate = Boolean(existingCreatedAt);

    if (!isUpdate) {
      const current = await getDoc(ref);
      if (current.exists()) {
        isUpdate = true;
        createdAtToKeep = current.data()?.createdAt;
      }
    }

    if (isUpdate) {
      await setDoc(ref, {
        ...payload,
        ...(createdAtToKeep ? { createdAt: createdAtToKeep } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleBannerEnabled(id: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'banners', id), {
      enabled,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banners/${id}`);
  }
}

export async function reorderBannersBatch(orderedBanners: BannerItem[]): Promise<void> {
  if (!orderedBanners.length) return;
  try {
    const batch = writeBatch(db);
    orderedBanners.forEach((banner, idx) => {
      batch.update(doc(db, 'banners', banner.id), {
        order: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'banners');
  }
}

export async function deleteBanner(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', id));
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `banners/${id}`);
  }
}

/* ---------- Categories & Subcategories CRUD & Migrations ---------- */
export async function fetchAllCategories(): Promise<CategoryItem[]> {
  try {
    const snap = await getDocs(collection(db, 'categories'));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d, idx) => normalizeCategoryItem({ ...(d.data() || {}), id: d.id }, idx))
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

export async function saveCategory(
  category: CategoryItem,
  existingCreatedAt?: unknown
): Promise<void> {
  const clean = normalizeCategoryItem(category, category.order);
  const path = `categories/${clean.id}`;
  const ref = doc(db, 'categories', clean.id);
  const payload = prepareCategoryPayload(clean);

  try {
    let createdAtToKeep = existingCreatedAt;
    let isUpdate = Boolean(existingCreatedAt);

    if (!isUpdate) {
      const current = await getDoc(ref);
      if (current.exists()) {
        isUpdate = true;
        createdAtToKeep = current.data()?.createdAt;
      }
    }

    if (isUpdate) {
      await setDoc(ref, {
        ...payload,
        ...(createdAtToKeep ? { createdAt: createdAtToKeep } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCategoriesBatch(
  items: CategoryItem[],
  existingMap?: Map<string, CategoryItem>
): Promise<{ created: number; updated: number }> {
  if (!items.length) return { created: 0, updated: 0 };
  let created = 0;
  let updated = 0;

  try {
    for (const chunk of chunkArray(items, 400)) {
      const batch = writeBatch(db);
      chunk.forEach((raw) => {
        const clean = normalizeCategoryItem(raw, raw.order);
        const ref = doc(db, 'categories', clean.id);
        const payload = prepareCategoryPayload(clean);
        const existing = existingMap?.get(clean.id);
        if (existing) {
          updated += 1;
          batch.set(ref, {
            ...payload,
            ...(existing.createdAt ? { createdAt: existing.createdAt } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          created += 1;
          batch.set(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }
    clearSiteDataCache();
    return { created, updated };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

export async function toggleCategoryVisibility(id: string, visible: boolean): Promise<void> {
  if (id === BUILTIN_OTHER_SLUG) {
    throw new Error('The built-in "Other" category cannot be hidden.');
  }
  try {
    await updateDoc(doc(db, 'categories', id), {
      visible,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${id}`);
  }
}

export async function renameCategory(id: string, name: string): Promise<void> {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) throw new Error('Category name is required.');
  try {
    await updateDoc(doc(db, 'categories', id), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${id}`);
  }
}

export async function reorderCategoriesBatch(orderedSiblings: CategoryItem[]): Promise<void> {
  if (!orderedSiblings.length) return;
  try {
    for (const chunk of chunkArray(orderedSiblings, 400)) {
      const batch = writeBatch(db);
      chunk.forEach((cat) => {
        batch.update(doc(db, 'categories', cat.id), {
          order: cat.order,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'categories');
  }
}

export async function deleteSubcategoryWithMigration(
  subcat: CategoryItem,
  products: CatalogItem[],
  builderParts: CatalogItem[]
): Promise<{ updatedProducts: number; updatedParts: number }> {
  if (!subcat.parentId) {
    throw new Error('Expected a subcategory.');
  }

  const affectedProducts = products.filter(
    (p) => p.cat === subcat.parentId && p.subcategory === subcat.slug
  );
  const affectedParts = builderParts.filter(
    (p) => p.cat === subcat.parentId && p.subcategory === subcat.slug
  );

  type BatchOp =
    | { kind: 'update'; col: 'products' | 'builderParts'; id: string; data: Record<string, unknown> }
    | { kind: 'delete'; col: 'categories'; id: string };

  const ops: BatchOp[] = [
    ...affectedProducts.map((p) => ({
      kind: 'update' as const,
      col: 'products' as const,
      id: p.id,
      data: { subcategory: '', updatedAt: serverTimestamp() },
    })),
    ...affectedParts.map((p) => ({
      kind: 'update' as const,
      col: 'builderParts' as const,
      id: p.id,
      data: { subcategory: '', updatedAt: serverTimestamp() },
    })),
    { kind: 'delete' as const, col: 'categories' as const, id: subcat.id },
  ];

  try {
    for (const chunk of chunkArray(ops, 400)) {
      const batch = writeBatch(db);
      chunk.forEach((op) => {
        if (op.kind === 'update') {
          batch.update(doc(db, op.col, op.id), op.data);
        } else {
          batch.delete(doc(db, op.col, op.id));
        }
      });
      await batch.commit();
    }
    clearCatalogCache();
    clearSiteDataCache();
    return {
      updatedProducts: affectedProducts.length,
      updatedParts: affectedParts.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${subcat.id}`);
  }
}

export async function deleteCategoryWithMigration(
  category: CategoryItem,
  destinationSlug: string,
  allCategories: CategoryItem[],
  products: CatalogItem[]
): Promise<{ updatedProducts: number; deletedSubcategories: number }> {
  if (category.id === BUILTIN_OTHER_SLUG || category.parentId) {
    throw new Error(
      category.id === BUILTIN_OTHER_SLUG
        ? 'The built-in "Other" category cannot be deleted.'
        : 'Use subcategory delete for subcategories.'
    );
  }

  const targetCat = String(destinationSlug || BUILTIN_OTHER_SLUG).trim() || BUILTIN_OTHER_SLUG;
  if (targetCat === category.id) {
    throw new Error('Choose a different destination category.');
  }

  const childSubcats = allCategories.filter((c) => c.parentId === category.id);
  const affectedProducts = products.filter((p) => p.cat === category.id);

  type BatchOp =
    | { kind: 'update'; col: 'products'; id: string; data: Record<string, unknown> }
    | { kind: 'delete'; col: 'categories'; id: string };

  const ops: BatchOp[] = [
    ...affectedProducts.map((p) => ({
      kind: 'update' as const,
      col: 'products' as const,
      id: p.id,
      data: {
        cat: targetCat,
        subcategory: '',
        updatedAt: serverTimestamp(),
      },
    })),
    ...childSubcats.map((sub) => ({
      kind: 'delete' as const,
      col: 'categories' as const,
      id: sub.id,
    })),
    { kind: 'delete' as const, col: 'categories' as const, id: category.id },
  ];

  try {
    for (const chunk of chunkArray(ops, 400)) {
      const batch = writeBatch(db);
      chunk.forEach((op) => {
        if (op.kind === 'update') {
          batch.update(doc(db, op.col, op.id), op.data);
        } else {
          batch.delete(doc(db, op.col, op.id));
        }
      });
      await batch.commit();
    }
    clearCatalogCache();
    clearSiteDataCache();
    return {
      updatedProducts: affectedProducts.length,
      deletedSubcategories: childSubcats.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${category.id}`);
  }
}

/* ---------- Enquiries CRUD ---------- */
export async function fetchAllEnquiries(): Promise<EnquiryItem[]> {
  try {
    const snap = await getDocs(collection(db, 'enquiries'));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d) => normalizeEnquiryItem({ ...(d.data() || {}), id: d.id }))
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enquiries');
  }
}

export async function updateEnquiry(
  id: string,
  updates: { status: EnquiryStatus; note: string }
): Promise<void> {
  const path = `enquiries/${id}`;
  try {
    await updateDoc(doc(db, 'enquiries', id), {
      status: updates.status,
      note: updates.note.trim().slice(0, 1999),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEnquiry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'enquiries', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `enquiries/${id}`);
  }
}

/* ---------- Site Content & Site Settings ---------- */
export async function fetchSiteContentAndSettings(): Promise<{
  content: SiteContentBundle;
  settings: SiteSettings;
}> {
  try {
    const [homeSnap, aboutSnap, contactSnap, offersSnap, siteSnap] = await Promise.all([
      getDoc(doc(db, 'content', 'home')),
      getDoc(doc(db, 'content', 'about')),
      getDoc(doc(db, 'content', 'contact')),
      getDoc(doc(db, 'content', 'offers')),
      getDoc(doc(db, 'settings', 'site')),
    ]);

    const content = normalizeContentBundle({
      home: homeSnap.exists() ? (homeSnap.data() as SiteContentBundle['home']) : {},
      about: aboutSnap.exists() ? (aboutSnap.data() as SiteContentBundle['about']) : {},
      contact: contactSnap.exists() ? (contactSnap.data() as SiteContentBundle['contact']) : {},
      offers: offersSnap.exists() ? (offersSnap.data() as SiteContentBundle['offers']) : {},
    });

    const settings = normalizeSiteSettings(
      siteSnap.exists() ? (siteSnap.data() as Partial<SiteSettings>) : DEFAULT_SITE_SETTINGS
    );

    return { content, settings };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'content/settings');
  }
}

export async function saveSiteContentDoc<K extends keyof SiteContentBundle>(
  pageKey: K,
  data: SiteContentBundle[K]
): Promise<void> {
  const path = `content/${pageKey}`;
  const clean =
    pageKey === 'home'
      ? normalizeHomeContent(data as SiteContentBundle['home'])
      : pageKey === 'about'
      ? normalizeAboutContent(data as SiteContentBundle['about'])
      : pageKey === 'contact'
      ? normalizeContactContent(data as SiteContentBundle['contact'])
      : normalizeOffersContent(data as SiteContentBundle['offers']);

  try {
    await setDoc(doc(db, 'content', pageKey), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSiteSettingsDoc(settings: SiteSettings): Promise<void> {
  const payload = prepareSiteSettingsPayload(settings);
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    clearSiteDataCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/site');
  }
}

/* ---------- Import Current Data & Backup / Restore ---------- */
export async function importSeedDataToFirestore(overwriteExisting: boolean): Promise<{
  productsWritten: number;
  partsWritten: number;
  categoriesWritten: number;
  offersWritten: number;
  bannersWritten: number;
  contentDocsWritten: number;
  settingsWritten: number;
}> {
  const [existingProducts, existingParts, existingCategories, existingOffers, existingBanners] = await Promise.all([
    fetchAllCollectionDocs('products'),
    fetchAllCollectionDocs('builderParts'),
    fetchAllCategories(),
    fetchAllOffers(),
    fetchAllBanners(),
  ]);

  const prodMap = new Map(existingProducts.map((p) => [p.id, p]));
  const partMap = new Map(existingParts.map((p) => [p.id, p]));
  const catMap = new Map(existingCategories.map((c) => [c.id, c]));
  const offerMap = new Map(existingOffers.map((o) => [o.id, o]));
  const bannerMap = new Map(existingBanners.map((b) => [b.id, b]));

  const productsToWrite = overwriteExisting
    ? SEED_STOREFRONT_PRODUCTS
    : SEED_STOREFRONT_PRODUCTS.filter((p) => !prodMap.has(p.id));
  const partsToWrite = overwriteExisting
    ? SEED_BUILDER_PARTS
    : SEED_BUILDER_PARTS.filter((p) => !partMap.has(p.id));
  const categoriesToWrite = overwriteExisting
    ? DEFAULT_CATEGORIES
    : DEFAULT_CATEGORIES.filter((c) => !catMap.has(c.id));
  const offersToWrite = overwriteExisting
    ? DEFAULT_OFFERS
    : DEFAULT_OFFERS.filter((o) => !offerMap.has(o.id));
  const bannersToWrite = overwriteExisting
    ? DEFAULT_BANNERS
    : DEFAULT_BANNERS.filter((b) => !bannerMap.has(b.id));

  await importCatalogBatch('products', productsToWrite, prodMap);
  await importCatalogBatch('builderParts', partsToWrite, partMap);
  await saveCategoriesBatch(categoriesToWrite, catMap);

  try {
    if (offersToWrite.length) {
      const offerBatch = writeBatch(db);
      offersToWrite.forEach((offer) => {
        const ref = doc(db, 'offers', offer.id);
        const existing = offerMap.get(offer.id);
        offerBatch.set(ref, {
          ...prepareOfferPayload(offer),
          ...(existing?.createdAt ? { createdAt: existing.createdAt } : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        });
      });
      await offerBatch.commit();
    }

    if (bannersToWrite.length) {
      const bannerBatch = writeBatch(db);
      bannersToWrite.forEach((banner) => {
        const ref = doc(db, 'banners', banner.id);
        const existing = bannerMap.get(banner.id);
        bannerBatch.set(ref, {
          ...prepareBannerPayload(banner),
          ...(existing?.createdAt ? { createdAt: existing.createdAt } : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        });
      });
      await bannerBatch.commit();
    }

    const contentKeys: Array<keyof SiteContentBundle> = ['home', 'about', 'contact', 'offers'];
    let contentDocsWritten = 0;
    for (const k of contentKeys) {
      const ref = doc(db, 'content', k);
      if (!overwriteExisting) {
        const snap = await getDoc(ref);
        if (snap.exists()) continue;
      }
      await setDoc(ref, {
        ...DEFAULT_SITE_CONTENT[k],
        updatedAt: serverTimestamp(),
      });
      contentDocsWritten += 1;
    }

    let settingsWritten = 0;
    const settingsRef = doc(db, 'settings', 'site');
    const settingsSnap = overwriteExisting ? null : await getDoc(settingsRef);
    if (overwriteExisting || !settingsSnap || !settingsSnap.exists()) {
      await setDoc(settingsRef, {
        ...prepareSiteSettingsPayload(DEFAULT_SITE_SETTINGS),
        updatedAt: serverTimestamp(),
      });
      settingsWritten = 1;
    }

    clearCatalogCache();
    clearSiteDataCache();

    return {
      productsWritten: productsToWrite.length,
      partsWritten: partsToWrite.length,
      categoriesWritten: categoriesToWrite.length,
      offersWritten: offersToWrite.length,
      bannersWritten: bannersToWrite.length,
      contentDocsWritten,
      settingsWritten,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed-import');
  }
}

export async function fetchAdmins(): Promise<AdminUserRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'admins'));
    if (!snap || snap.empty) {
      return [];
    }
    return snap.docs
      .map((d) => {
        const data = (d.data() || {}) as Partial<AdminUserRecord>;
        return {
          email: d.id || '',
          role: data.role === 'owner' ? 'owner' : 'editor',
          displayName: typeof data.displayName === 'string' ? data.displayName : '',
          addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        } as AdminUserRecord;
      })
      .sort((a, b) =>
        a.role === 'owner' && b.role !== 'owner'
          ? -1
          : b.role === 'owner' && a.role !== 'owner'
          ? 1
          : (a.email || '').localeCompare(b.email || '')
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function addAdminEditor(
  emailRaw: string,
  displayName: string,
  addedByEmail: string
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(email) || email.length > 254) {
    throw new Error('Enter a valid email address.');
  }
  const path = `admins/${email}`;
  const ref = doc(db, 'admins', email);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error('That email already has admin access.');
    }
    await setDoc(ref, {
      email,
      role: 'editor',
      displayName: displayName.trim().slice(0, 120),
      addedBy: addedByEmail.toLowerCase().slice(0, 254),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'That email already has admin access.') {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAdminEditor(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (OWNER_EMAILS.includes(email)) {
    throw new Error('The primary owner account cannot be removed.');
  }
  const path = `admins/${email}`;
  try {
    await deleteDoc(doc(db, 'admins', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function exportFullBackupJson(includeAdmins: boolean): Promise<Record<string, unknown>> {
  const [products, builderParts, categories, offers, banners, siteBundle, enquiries] = await Promise.all([
    fetchAllCollectionDocs('products'),
    fetchAllCollectionDocs('builderParts'),
    fetchAllCategories(),
    fetchAllOffers(),
    fetchAllBanners(),
    fetchSiteContentAndSettings(),
    fetchAllEnquiries().catch(() => []),
  ]);
  const admins = includeAdmins ? await fetchAdmins().catch(() => []) : [];
  return {
    exportedAt: new Date().toISOString(),
    store: siteBundle.settings.brandName || 'Computer Galaxy',
    youtubeId: extractYoutubeIdFromUrl(siteBundle.settings.youtubeUrl),
    products,
    builderParts,
    categories,
    offers,
    banners,
    content: siteBundle.content,
    settings: siteBundle.settings,
    enquiries,
    admins,
  };
}

export async function restoreBackupToFirestore(
  summary: BackupPreviewSummary
): Promise<{
  productsWritten: number;
  partsWritten: number;
  categoriesWritten: number;
  offersWritten: number;
  bannersWritten: number;
  contentWritten: number;
  settingsWritten: number;
}> {
  if (!summary.valid) {
    throw new Error(summary.error || 'Backup file is invalid.');
  }

  let productsWritten = 0;
  let partsWritten = 0;
  let categoriesWritten = 0;
  let offersWritten = 0;
  let bannersWritten = 0;
  let contentWritten = 0;
  let settingsWritten = 0;

  if (summary.products.length) {
    const existing = await fetchAllCollectionDocs('products');
    const res = await importCatalogBatch(
      'products',
      summary.products,
      new Map(existing.map((p) => [p.id, p]))
    );
    productsWritten = res.created + res.updated;
  }

  if (summary.builderParts.length) {
    const existing = await fetchAllCollectionDocs('builderParts');
    const res = await importCatalogBatch(
      'builderParts',
      summary.builderParts,
      new Map(existing.map((p) => [p.id, p]))
    );
    partsWritten = res.created + res.updated;
  }

  if (summary.categories && summary.categories.length) {
    const existingCats = await fetchAllCategories();
    const res = await saveCategoriesBatch(
      summary.categories,
      new Map(existingCats.map((c) => [c.id, c]))
    );
    categoriesWritten = res.created + res.updated;
  }

  try {
    if (summary.offers.length) {
      const existingOffers = await fetchAllOffers();
      const existingOfferMap = new Map(existingOffers.map((o) => [o.id, o]));
      const CHUNK = 350;
      for (let i = 0; i < summary.offers.length; i += CHUNK) {
        const batch = writeBatch(db);
        summary.offers.slice(i, i + CHUNK).forEach((offer) => {
          const ref = doc(db, 'offers', offer.id);
          const prev = existingOfferMap.get(offer.id);
          batch.set(ref, {
            ...prepareOfferPayload(offer),
            ...(prev?.createdAt ? { createdAt: prev.createdAt } : { createdAt: serverTimestamp() }),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      offersWritten = summary.offers.length;
    }

    if (summary.banners && summary.banners.length) {
      const existingBanners = await fetchAllBanners();
      const existingBannerMap = new Map(existingBanners.map((b) => [b.id, b]));
      const CHUNK = 350;
      for (let i = 0; i < summary.banners.length; i += CHUNK) {
        const batch = writeBatch(db);
        summary.banners.slice(i, i + CHUNK).forEach((banner) => {
          const ref = doc(db, 'banners', banner.id);
          const prev = existingBannerMap.get(banner.id);
          batch.set(ref, {
            ...prepareBannerPayload(banner),
            ...(prev?.createdAt ? { createdAt: prev.createdAt } : { createdAt: serverTimestamp() }),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      bannersWritten = summary.banners.length;
    }

    const contentKeys = ['home', 'about', 'contact', 'offers'] as const;
    for (const k of contentKeys) {
      const entry = summary.content[k];
      if (entry) {
        await saveSiteContentDoc(k, entry as SiteContentBundle[typeof k]);
        contentWritten += 1;
      }
    }

    if (summary.settings) {
      await saveSiteSettingsDoc(summary.settings);
      settingsWritten = 1;
    }

    clearCatalogCache();
    clearSiteDataCache();

    return {
      productsWritten,
      partsWritten,
      categoriesWritten,
      offersWritten,
      bannersWritten,
      contentWritten,
      settingsWritten,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'backup-restore');
  }
}
