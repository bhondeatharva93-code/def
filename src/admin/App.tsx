import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminSession,
  fetchAllBanners,
  fetchAllCategories,
  fetchAllCollectionDocs,
  fetchAllEnquiries,
  fetchAllOffers,
  fetchSiteContentAndSettings,
  signOutAdmin,
  subscribeAdminAuth,
} from '../data/adminApi';
import {
  CatalogItem,
  CategoryItem,
  DEFAULT_CATEGORIES,
  ensureBuiltinOtherCategory,
  extractExistingCompatOptions,
  slugifyId,
} from '../data/catalogHelpers';
import {
  BannerItem,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  EnquiryItem,
  OfferItem,
  SiteContentBundle,
  SiteSettings,
} from '../data/siteDefaults';
import { ConfirmDialog, ConfirmState, ToastItem, ToastStack } from './components/ConfirmAndToast';
import { CatalogItemDrawer } from './components/CatalogItemDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BannersView } from './views/BannersView';
import { CatalogManagerView } from './views/CatalogManagerView';
import { CategoriesView } from './views/CategoriesView';
import { DashboardView } from './views/DashboardView';
import { EnquiriesView } from './views/EnquiriesView';
import { IntroVideoView } from './views/IntroVideoView';
import { LoginView } from './views/LoginView';
import { OffersView } from './views/OffersView';
import { SettingsView } from './views/SettingsView';
import { SiteContentView } from './views/SiteContentView';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'builderParts'
  | 'categories'
  | 'offers'
  | 'banners'
  | 'introVideo'
  | 'enquiries'
  | 'content'
  | 'settings';

function isLoginPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/admin/login';
}

function formatReadableError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string | null };
    if (parsed && parsed.error) {
      return parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
    }
  } catch {
    // Plain error string
  }
  return raw || fallback;
}

export function AdminApp() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [authReady, setAuthReady] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<CatalogItem[]>([]);
  const [builderParts, setBuilderParts] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContentBundle>(DEFAULT_SITE_CONTENT);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  const [categoryAddTrigger, setCategoryAddTrigger] = useState(0);
  const [offerAddTrigger, setOfferAddTrigger] = useState(0);
  const [bannerAddTrigger, setBannerAddTrigger] = useState(0);
  const [pendingEnquiryId, setPendingEnquiryId] = useState<string | null>(null);

  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    mode: 'products' | 'builderParts';
    item: CatalogItem | null;
    isNew: boolean;
  }>({ open: false, mode: 'products', item: null, isNew: true });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const addToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const navigateRoute = useCallback((target: string) => {
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
      setPathname(target);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsub = subscribeAdminAuth(
      (nextSession, errMsg) => {
        setSession(nextSession);
        setAuthError(nextSession ? '' : errMsg || '');
        setAuthReady(true);
      },
      (checking) => {
        setAuthChecking(checking);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || authChecking) return;
    if (!session && !isLoginPath(pathname)) {
      navigateRoute('/admin/login');
    } else if (session && isLoginPath(pathname)) {
      navigateRoute('/admin');
    }
  }, [authReady, authChecking, session, pathname, navigateRoute]);

  const loadAllData = useCallback(async () => {
    if (!session) return;
    setLoadingCatalog(true);
    setCatalogError('');
    try {
      const [prods, parts, catRows, offerRows, bannerRows, enquiryRows, siteData] = await Promise.all([
        fetchAllCollectionDocs('products'),
        fetchAllCollectionDocs('builderParts'),
        fetchAllCategories(),
        fetchAllOffers(),
        fetchAllBanners(),
        fetchAllEnquiries(),
        fetchSiteContentAndSettings(),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setBuilderParts(Array.isArray(parts) ? parts : []);
      setCategories(Array.isArray(catRows) ? catRows : []);
      setOffers(Array.isArray(offerRows) ? offerRows : []);
      setBanners(Array.isArray(bannerRows) ? bannerRows : []);
      setEnquiries(Array.isArray(enquiryRows) ? enquiryRows : []);
      setSiteContent(siteData.content);
      setSiteSettings(siteData.settings);
    } catch (err) {
      const message = formatReadableError(err, 'Failed to load store data from Firestore.');
      setCatalogError(message);
      addToast(message, 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [session, addToast]);

  useEffect(() => {
    if (session) {
      void loadAllData();
    } else {
      setProducts([]);
      setBuilderParts([]);
      setCategories([]);
      setOffers([]);
      setBanners([]);
      setEnquiries([]);
      setSiteContent(DEFAULT_SITE_CONTENT);
      setSiteSettings(DEFAULT_SITE_SETTINGS);
      setCatalogError('');
    }
  }, [session, loadAllData]);

  const effectiveCategories = useMemo(
    () => ensureBuiltinOtherCategory(categories.length ? categories : DEFAULT_CATEGORIES),
    [categories]
  );
  const compatPools = useMemo(() => extractExistingCompatOptions(builderParts), [builderParts]);
  const newEnquiryCount = useMemo(
    () => enquiries.filter((e) => e.status === 'new').length,
    [enquiries]
  );
  const cloudinaryConfig = useMemo(
    () => ({
      cloudName: siteSettings.cloudinaryCloudName,
      uploadPreset: siteSettings.cloudinaryUploadPreset,
    }),
    [siteSettings.cloudinaryCloudName, siteSettings.cloudinaryUploadPreset]
  );

  const handleAskConfirm = useCallback(
    (st: ConfirmState) => {
      setConfirmState({
        ...st,
        onConfirm: async () => {
          setConfirmBusy(true);
          try {
            await st.onConfirm();
            setConfirmState(null);
          } catch (err) {
            addToast(formatReadableError(err, 'Action failed.'), 'error');
          } finally {
            setConfirmBusy(false);
          }
        },
      });
    },
    [addToast]
  );

  const handleCloseDrawer = (isDirty: boolean) => {
    if (!isDirty) {
      setDrawerState((s) => ({ ...s, open: false }));
      return;
    }
    setConfirmState({
      title: 'Discard unsaved changes?',
      message: 'You have edited fields that have not been saved yet.',
      confirmLabel: 'Discard changes',
      danger: true,
      onConfirm: () => {
        setDrawerState((s) => ({ ...s, open: false }));
        setConfirmState(null);
      },
    });
  };

  if (!authReady || authChecking) {
    return (
      <div className="cg-boot-screen" role="status" aria-live="polite">
        <div className="cg-boot-spinner" aria-hidden="true" />
        <p>{authChecking ? 'Checking admin permissions...' : 'Checking admin session...'}</p>
      </div>
    );
  }

  if (!session || isLoginPath(pathname)) {
    return (
      <ErrorBoundary>
        <LoginView externalError={authError} />
      </ErrorBoundary>
    );
  }

  const pageTitle: Record<AdminTab, string> = {
    dashboard: 'Dashboard',
    products: 'Products',
    builderParts: 'Builder parts',
    categories: 'Categories',
    offers: 'Offers',
    banners: 'Banners',
    introVideo: 'Intro Video',
    enquiries: 'Enquiries',
    content: 'Site content',
    settings: 'Settings',
  };

  const openNewItem = (mode: 'products' | 'builderParts', defaultCat?: string) => {
    setDrawerState({
      open: true,
      mode,
      isNew: true,
      item: {
        id: '',
        cat: defaultCat || (mode === 'builderParts' ? 'cpu' : 'prebuilt'),
        brand: '',
        name: '',
        price: 0,
        mrp: 0,
        stock: true,
        visible: true,
        featured: false,
        sortOrder: 0,
        specs: [],
        tags: [],
      },
    });
  };

  const openEditItem = (mode: 'products' | 'builderParts', item: CatalogItem) => {
    setDrawerState({ open: true, mode, isNew: false, item });
  };

  const openDuplicateItem = (mode: 'products' | 'builderParts', item: CatalogItem) => {
    setDrawerState({
      open: true,
      mode,
      isNew: true,
      item: {
        ...item,
        id: slugifyId(`${item.name}-copy`, item.cat),
        name: `${item.name} (Copy)`,
        createdAt: undefined,
        updatedAt: undefined,
      },
    });
  };

  const handleTopPrimaryAdd = () => {
    if (tab === 'categories') {
      setCategoryAddTrigger((n) => n + 1);
    } else if (tab === 'offers') {
      setOfferAddTrigger((n) => n + 1);
    } else if (tab === 'banners') {
      setBannerAddTrigger((n) => n + 1);
    } else if (tab === 'builderParts') {
      openNewItem('builderParts');
    } else {
      openNewItem('products');
    }
  };

  const switchTab = (next: AdminTab) => {
    setTab(next);
    setMobileMenuOpen(false);
  };

  return (
    <ErrorBoundary>
      <div className="cg-shell">
        {mobileMenuOpen && (
          <div className="cg-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
        )}

        <aside className={`cg-sidebar${mobileMenuOpen ? ' is-open' : ''}`} aria-label="Admin navigation">
          <div className="cg-sidebar__head">
            <div className="cg-sidebar__title">
              <div className="cg-brand-mark" aria-hidden="true">CG</div>
              <div>
                <strong>Computer Galaxy</strong>
                <span>Admin Panel</span>
              </div>
            </div>
            <button
              type="button"
              className="cg-sidebar__close"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              ✕
            </button>
          </div>

          <nav className="cg-nav">
            <button
              type="button"
              className={`cg-nav__btn${tab === 'dashboard' ? ' is-active' : ''}`}
              onClick={() => switchTab('dashboard')}
            >
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'products' ? ' is-active' : ''}`}
              onClick={() => switchTab('products')}
            >
              <span>Products</span>
              <span className="cg-nav__count">{products.length}</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'builderParts' ? ' is-active' : ''}`}
              onClick={() => switchTab('builderParts')}
            >
              <span>Builder parts</span>
              <span className="cg-nav__count">{builderParts.length}</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'categories' ? ' is-active' : ''}`}
              onClick={() => switchTab('categories')}
            >
              <span>Categories</span>
              <span className="cg-nav__count">{effectiveCategories.length}</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'offers' ? ' is-active' : ''}`}
              onClick={() => switchTab('offers')}
            >
              <span>Offers</span>
              <span className="cg-nav__count">{offers.length}</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'banners' ? ' is-active' : ''}`}
              onClick={() => switchTab('banners')}
            >
              <span>Banners</span>
              <span className="cg-nav__count">{banners.length}</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'introVideo' ? ' is-active' : ''}`}
              onClick={() => switchTab('introVideo')}
            >
              <span>Intro Video</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'enquiries' ? ' is-active' : ''}`}
              onClick={() => switchTab('enquiries')}
            >
              <span>Enquiries</span>
              {newEnquiryCount > 0 && (
                <span className="cg-nav__count cg-nav__count--alert">{newEnquiryCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'content' ? ' is-active' : ''}`}
              onClick={() => switchTab('content')}
            >
              <span>Site content</span>
            </button>

            <button
              type="button"
              className={`cg-nav__btn${tab === 'settings' ? ' is-active' : ''}`}
              onClick={() => switchTab('settings')}
            >
              <span>Settings</span>
            </button>
          </nav>

          <div className="cg-sidebar__foot">
            <div className="cg-user-chip">
              <span className="cg-user-chip__role">{session.admin.role}</span>
              <span className="cg-user-chip__email">{session.admin.email}</span>
            </div>
            <div className="cg-sidebar__actions">
              <a className="cg-sidebar__link" href="/" target="_blank" rel="noopener noreferrer">
                View site
              </a>
              <button
                type="button"
                className="cg-sidebar__signout"
                onClick={() => void signOutAdmin()}
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        <div className="cg-main">
          <header className="cg-topbar">
            <div className="cg-topbar__left">
              <button
                type="button"
                className="cg-menu-btn"
                aria-label="Open menu"
                onClick={() => setMobileMenuOpen(true)}
              >
                ☰
              </button>
              <h1>{pageTitle[tab]}</h1>
            </div>
            <div className="cg-topbar__actions">
              <button
                type="button"
                className="cg-btn cg-btn--sm"
                disabled={loadingCatalog}
                onClick={() => void loadAllData()}
              >
                {loadingCatalog ? 'Refreshing...' : 'Refresh'}
              </button>
              <button
                type="button"
                className="cg-btn cg-btn--sm cg-btn--primary"
                onClick={handleTopPrimaryAdd}
              >
                + Add{' '}
                {tab === 'builderParts'
                  ? 'part'
                  : tab === 'categories'
                  ? 'category'
                  : tab === 'offers'
                  ? 'offer'
                  : tab === 'banners'
                  ? 'banner'
                  : 'product'}
              </button>
            </div>
          </header>

          <main className="cg-content">
            {tab === 'dashboard' && (
              <DashboardView
                products={products}
                builderParts={builderParts}
                categoriesCount={effectiveCategories.length}
                offersCount={offers.length}
                banners={banners}
                enquiries={enquiries}
                loading={loadingCatalog}
                error={catalogError}
                onRetry={() => void loadAllData()}
                onAddProduct={() => openNewItem('products')}
                onSelectEnquiry={(id) => {
                  setPendingEnquiryId(id);
                  setTab('enquiries');
                }}
                onNavigateTab={(next) => setTab(next)}
              />
            )}

            {tab === 'products' && (
              <CatalogManagerView
                mode="products"
                items={products}
                categories={effectiveCategories}
                loading={loadingCatalog}
                error={catalogError}
                onRefresh={loadAllData}
                onOpenNew={(cat) => openNewItem('products', cat)}
                onOpenEdit={(item) => openEditItem('products', item)}
                onDuplicate={(item) => openDuplicateItem('products', item)}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'builderParts' && (
              <CatalogManagerView
                mode="builderParts"
                items={builderParts}
                categories={effectiveCategories}
                loading={loadingCatalog}
                error={catalogError}
                onRefresh={loadAllData}
                onOpenNew={(cat) => openNewItem('builderParts', cat)}
                onOpenEdit={(item) => openEditItem('builderParts', item)}
                onDuplicate={(item) => openDuplicateItem('builderParts', item)}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'categories' && (
              <CategoriesView
                categories={categories}
                products={products}
                builderParts={builderParts}
                loading={loadingCatalog}
                error={catalogError}
                addTrigger={categoryAddTrigger}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'offers' && (
              <OffersView
                offers={offers}
                loading={loadingCatalog}
                error={catalogError}
                cloudinaryConfig={cloudinaryConfig}
                addTrigger={offerAddTrigger}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'banners' && (
              <BannersView
                banners={banners}
                loading={loadingCatalog}
                error={catalogError}
                cloudinaryConfig={cloudinaryConfig}
                addTrigger={bannerAddTrigger}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'introVideo' && (
              <IntroVideoView
                settings={siteSettings}
                loading={loadingCatalog}
                error={catalogError}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'enquiries' && (
              <EnquiriesView
                enquiries={enquiries}
                loading={loadingCatalog}
                error={catalogError}
                initialSelectedId={pendingEnquiryId}
                onClearInitialSelected={() => setPendingEnquiryId(null)}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'content' && (
              <SiteContentView
                content={siteContent}
                settings={siteSettings}
                loading={loadingCatalog}
                error={catalogError}
                onRefresh={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}

            {tab === 'settings' && (
              <SettingsView
                currentAdmin={session.admin}
                existingProductCount={products.length}
                existingPartCount={builderParts.length}
                existingOfferCount={offers.length}
                settings={siteSettings}
                contactContent={siteContent.contact}
                onRefreshAll={loadAllData}
                onAskConfirm={handleAskConfirm}
                onToast={addToast}
              />
            )}
          </main>
        </div>

        <CatalogItemDrawer
          open={drawerState.open}
          mode={drawerState.mode}
          initialItem={drawerState.item}
          isNew={drawerState.isNew}
          categories={effectiveCategories}
          compatPools={compatPools}
          cloudinaryConfig={cloudinaryConfig}
          onCloseRequest={handleCloseDrawer}
          onSaved={async (saved, wasNew) => {
            setDrawerState((s) => ({ ...s, open: false }));
            await loadAllData();
            addToast(`${wasNew ? 'Created' : 'Saved'} "${saved.name}".`);
          }}
        />

        <ConfirmDialog
          state={confirmState}
          busy={confirmBusy}
          onClose={() => {
            if (!confirmBusy) setConfirmState(null);
          }}
        />

        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    </ErrorBoundary>
  );
}
