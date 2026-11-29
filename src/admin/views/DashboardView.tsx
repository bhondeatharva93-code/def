import React from 'react';
import { CatalogItem } from '../../data/catalogHelpers';
import { BannerItem, EnquiryItem } from '../../data/siteDefaults';
import {
  computeEnquiryMetrics,
  getBannerStatus,
  getExpiringSoonBanners,
  getKolkataDateString,
  toTimestampMs,
} from '../../data/siteHelpers';

interface DashboardViewProps {
  products: CatalogItem[];
  builderParts: CatalogItem[];
  categoriesCount?: number;
  offersCount: number;
  banners: BannerItem[];
  enquiries: EnquiryItem[];
  loading: boolean;
  error?: string;
  onRetry?: () => void;
  onAddProduct: () => void;
  onSelectEnquiry: (enquiryId: string) => void;
  onNavigateTab: (
    tab:
      | 'products'
      | 'builderParts'
      | 'categories'
      | 'offers'
      | 'banners'
      | 'introVideo'
      | 'enquiries'
      | 'content'
      | 'settings'
  ) => void;
}

function formatShortDate(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function DashboardView({
  products,
  builderParts,
  categoriesCount = 0,
  offersCount,
  banners,
  enquiries,
  loading,
  error,
  onRetry,
  onAddProduct,
  onSelectEnquiry,
  onNavigateTab,
}: DashboardViewProps) {
  const safeProducts = Array.isArray(products) ? products : [];
  const safeBuilderParts = Array.isArray(builderParts) ? builderParts : [];
  const safeBanners = Array.isArray(banners) ? banners : [];
  const safeEnquiries = Array.isArray(enquiries) ? enquiries : [];
  const allItems = [...safeProducts, ...safeBuilderParts];
  const inStockCount = allItems.filter((i) => Boolean(i?.stock)).length;
  const outStockCount = allItems.filter((i) => !i?.stock).length;
  const hiddenCount = allItems.filter((i) => i?.visible === false).length;
  const metrics = computeEnquiryMetrics(safeEnquiries);
  const todayIst = getKolkataDateString();
  const liveBannersCount = safeBanners.filter((b) => getBannerStatus(b, todayIst) === 'live').length;
  const expiringBanners = getExpiringSoonBanners(safeBanners, 3, todayIst);

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div
          className="cg-alert-error cg-alert-error--light"
          role="alert"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span>Could not load store data from Firestore: {error}</span>
          {onRetry && (
            <button type="button" className="cg-btn cg-btn--sm" onClick={onRetry}>
              Retry
            </button>
          )}
        </div>
      )}

      <section className="cg-stats-grid" aria-label="Catalog and enquiry summary">
        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Total products</span>
          <strong className="cg-stat-card__value">{loading ? '...' : safeProducts.length}</strong>
          <span className="cg-stat-card__hint">Storefront PCs, laptops, displays &amp; gear</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">In stock</span>
          <strong className="cg-stat-card__value" style={{ color: 'var(--ok)' }}>
            {loading ? '...' : inStockCount}
          </strong>
          <span className="cg-stat-card__hint">Across products &amp; builder parts</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Out of stock</span>
          <strong className="cg-stat-card__value" style={{ color: outStockCount ? 'var(--bad)' : 'inherit' }}>
            {loading ? '...' : outStockCount}
          </strong>
          <span className="cg-stat-card__hint">Marked as Sold out on store</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Hidden</span>
          <strong className="cg-stat-card__value" style={{ color: hiddenCount ? 'var(--warn)' : 'inherit' }}>
            {loading ? '...' : hiddenCount}
          </strong>
          <span className="cg-stat-card__hint">Not shown on public pages</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Builder parts</span>
          <strong className="cg-stat-card__value">{loading ? '...' : safeBuilderParts.length}</strong>
          <span className="cg-stat-card__hint">CPUs, boards, RAM, GPUs, SSDs, PSUs &amp; cases</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Categories</span>
          <strong className="cg-stat-card__value">{loading ? '...' : categoriesCount}</strong>
          <span className="cg-stat-card__hint">Shop categories &amp; subcategories</span>
        </div>
      </section>

      {!loading && expiringBanners.length > 0 && (
        <div
          className="cg-alert-warn"
          role="status"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong>Banner expiry reminder:</strong>{' '}
            {expiringBanners
              .map(({ banner, daysRemaining }) =>
                daysRemaining === 0
                  ? `"${banner.title}" expires today (${banner.endDate})`
                  : `"${banner.title}" expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${banner.endDate})`
              )
              .join(' · ')}
          </span>
          <button
            type="button"
            className="cg-btn cg-btn--sm"
            onClick={() => onNavigateTab('banners')}
          >
            Manage banners
          </button>
        </div>
      )}

      <section className="cg-stats-grid" aria-label="Enquiries and offers summary">
        <div className="cg-stat-card">
          <span className="cg-stat-card__label">New enquiries today</span>
          <strong className="cg-stat-card__value">{loading ? '...' : metrics.todayCount}</strong>
          <span className="cg-stat-card__hint">Submitted with status new today</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">New this week</span>
          <strong className="cg-stat-card__value">{loading ? '...' : metrics.weekCount}</strong>
          <span className="cg-stat-card__hint">New enquiries over the last 7 days</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Needs follow-up</span>
          <strong
            className="cg-stat-card__value"
            style={{ color: metrics.needsFollowUpCount ? 'var(--bad)' : 'inherit' }}
          >
            {loading ? '...' : metrics.needsFollowUpCount}
          </strong>
          <span className="cg-stat-card__hint">Status new for more than 2 days</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Offers cards</span>
          <strong className="cg-stat-card__value">{loading ? '...' : offersCount}</strong>
          <span className="cg-stat-card__hint">Managed deal cards on /offers</span>
        </div>

        <div className="cg-stat-card">
          <span className="cg-stat-card__label">Live banners</span>
          <strong
            className="cg-stat-card__value"
            style={{ color: liveBannersCount ? 'var(--ok)' : 'inherit' }}
          >
            {loading ? '...' : liveBannersCount}
          </strong>
          <span className="cg-stat-card__hint">Active offer banners on Home &amp; Offers</span>
        </div>
      </section>

      <section className="cg-panel" style={{ display: 'grid', gap: '0.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.1rem' }}>Latest 5 enquiries</h2>
          <button
            type="button"
            className="cg-btn cg-btn--sm"
            onClick={() => onNavigateTab('enquiries')}
          >
            View all enquiries ({safeEnquiries.length})
          </button>
        </div>

        {metrics.latest.length === 0 ? (
          <p className="cg-field-hint">
            No customer enquiries recorded yet. Submissions from the Contact Us page will show up here.
          </p>
        ) : (
          <div className="cg-latest-enquiries">
            {metrics.latest.map((item) => (
              <div key={item.id} className="cg-admin-row">
                <div>
                  <strong>{item.name}</strong>{' '}
                  <span className="cg-badge cg-badge--gold">{item.status}</span>
                  <div className="cg-item-sub">
                    <span>{item.mobile}</span>
                    <span>· {formatShortDate(item.createdAt)}</span>
                    {item.pcConfig && <span>· {item.pcConfig}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="cg-btn cg-btn--sm"
                  onClick={() => onSelectEnquiry(item.id)}
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="cg-quick-grid" aria-label="Quick actions">
        <div className="cg-panel" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Storefront shortcuts</h2>
          <p className="cg-field-hint">
            Add products, edit offers, update page texts, or open the live storefront to review changes.
          </p>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
            <button type="button" className="cg-btn cg-btn--primary" onClick={onAddProduct}>
              Add product
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('content')}>
              Edit site content
            </button>
            <a className="cg-btn" href="/" target="_blank" rel="noopener noreferrer">
              View website
            </a>
          </div>
        </div>

        <div className="cg-panel" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Management sections</h2>
          <p className="cg-field-hint">
            Jump straight to managing storefront items, builder slots, offers, enquiries, or settings.
          </p>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('products')}>
              Products
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('builderParts')}>
              Builder parts
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('categories')}>
              Categories
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('offers')}>
              Offers
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('banners')}>
              Banners
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('introVideo')}>
              Intro Video
            </button>
            <button type="button" className="cg-btn" onClick={() => onNavigateTab('settings')}>
              Settings &amp; backup
            </button>
          </div>
        </div>
      </section>

      {!loading && !error && safeProducts.length === 0 && safeBuilderParts.length === 0 && (
        <div className="cg-empty">
          <h3>Your Firestore catalog is currently empty</h3>
          <p>
            Public pages are displaying the bundled starter catalog until you import or add items here. Open Settings to run "Import current data" and copy all existing products, builder parts, offers, texts, and settings into Firestore.
          </p>
          <button type="button" className="cg-btn cg-btn--primary" onClick={() => onNavigateTab('settings')}>
            Go to Settings &amp; Import
          </button>
        </div>
      )}
    </div>
  );
}
