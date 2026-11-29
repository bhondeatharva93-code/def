import React, { useEffect, useState } from 'react';
import { CloudinaryRuntimeConfig } from '../../config/images';
import {
  deleteBanner,
  reorderBannersBatch,
  saveBanner,
  toggleBannerEnabled,
} from '../../data/adminApi';
import { slugifyId } from '../../data/catalogHelpers';
import { BANNER_LINK_PRESETS, BannerItem } from '../../data/siteDefaults';
import {
  BannerStatus,
  getBannerDaysRemaining,
  getBannerStatus,
  getKolkataDateString,
  normalizeBannerItem,
  validateBannerItem,
} from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';
import { ImageField } from '../components/ImageField';

interface BannersViewProps {
  banners: BannerItem[];
  loading: boolean;
  error?: string;
  cloudinaryConfig?: CloudinaryRuntimeConfig;
  addTrigger: number;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const STATUS_META: Record<BannerStatus, { label: string; badgeClass: string }> = {
  live: { label: 'Live', badgeClass: 'cg-badge--ok' },
  scheduled: { label: 'Scheduled', badgeClass: 'cg-badge--gold' },
  expired: { label: 'Expired', badgeClass: 'cg-badge--bad' },
  hidden: { label: 'Hidden', badgeClass: 'cg-badge--muted' },
};

function formatBannerDates(b: BannerItem): string {
  if (!b.startDate && !b.endDate) return 'Always active (no date limit)';
  if (b.startDate && b.endDate) return `${b.startDate} → ${b.endDate} (IST)`;
  if (b.startDate) return `From ${b.startDate} (IST)`;
  return `Until ${b.endDate} (IST)`;
}

function formatBannerPlaces(b: BannerItem): string {
  const places: string[] = [];
  if (b.showOnHome) places.push('Home');
  if (b.showOnOffersPage) places.push('Offers page');
  return places.length ? places.join(' · ') : 'No placement selected';
}

export function BannersView({
  banners,
  loading,
  error,
  cloudinaryConfig,
  addTrigger,
  onRefresh,
  onAskConfirm,
  onToast,
}: BannersViewProps) {
  const safeBanners = Array.isArray(banners) ? banners : [];
  const todayIst = getKolkataDateString();
  const liveCount = safeBanners.filter((b) => getBannerStatus(b, todayIst) === 'live').length;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [editingOriginalCreatedAt, setEditingOriginalCreatedAt] = useState<unknown>(undefined);
  const [draft, setDraft] = useState<BannerItem>(() =>
    normalizeBannerItem({
      id: '',
      title: '',
      alt: '',
      desktopImg: '',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '',
      endDate: '',
      enabled: true,
      order: 0,
    })
  );
  const [customHrefMode, setCustomHrefMode] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const presetHrefs = BANNER_LINK_PRESETS.map((p) => p.href);

  const openNewBanner = () => {
    const nextOrder = safeBanners.length
      ? Math.max(...safeBanners.map((b) => Number(b.order) || 0)) + 1
      : 0;
    setIsNew(true);
    setEditingOriginalCreatedAt(undefined);
    setDraft(
      normalizeBannerItem({
        id: '',
        title: '',
        alt: '',
        desktopImg: '',
        mobileImg: '',
        href: '/offers',
        showOnHome: true,
        showOnOffersPage: true,
        startDate: '',
        endDate: '',
        enabled: true,
        order: nextOrder,
      })
    );
    setCustomHrefMode(false);
    setErrors({});
    setDrawerOpen(true);
  };

  const openEditBanner = (banner: BannerItem) => {
    const clean = normalizeBannerItem(banner, banner.order);
    setIsNew(false);
    setEditingOriginalCreatedAt(banner.createdAt);
    setDraft(clean);
    setCustomHrefMode(!presetHrefs.includes(clean.href));
    setErrors({});
    setDrawerOpen(true);
  };

  const openDuplicateBanner = (banner: BannerItem) => {
    const clean = normalizeBannerItem(banner, banner.order);
    const nextOrder = safeBanners.length
      ? Math.max(...safeBanners.map((b) => Number(b.order) || 0)) + 1
      : 0;
    const copyTitle = `${clean.title} (Copy)`.slice(0, 200);
    setIsNew(true);
    setEditingOriginalCreatedAt(undefined);
    setDraft({
      ...clean,
      id: slugifyId(`${clean.id || clean.title}-copy`, 'banner'),
      title: copyTitle,
      order: nextOrder,
      createdAt: undefined,
      updatedAt: undefined,
    });
    setCustomHrefMode(!presetHrefs.includes(clean.href));
    setErrors({});
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (addTrigger > 0) {
      openNewBanner();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTrigger]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedId = draft.id.trim() || slugifyId(draft.title || 'banner', 'banner');
    const candidate = normalizeBannerItem({
      ...draft,
      id: resolvedId,
      title: draft.title.trim(),
      alt: (draft.alt || draft.title || '').trim(),
      desktopImg: draft.desktopImg.trim(),
      mobileImg: draft.mobileImg.trim(),
      href: draft.href.trim(),
    });
    const valErrs = validateBannerItem(candidate);
    if (Object.keys(valErrs).length > 0) {
      setErrors(valErrs);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await saveBanner(candidate, isNew ? undefined : editingOriginalCreatedAt);
      setDrawerOpen(false);
      await onRefresh();
      onToast(`${isNew ? 'Created' : 'Saved'} banner "${candidate.title}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save banner.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (banner: BannerItem) => {
    setBusyId(banner.id);
    try {
      await toggleBannerEnabled(banner.id, !banner.enabled);
      await onRefresh();
      onToast(
        `"${banner.title}" is now ${!banner.enabled ? 'enabled' : 'disabled'}.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update banner.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= safeBanners.length || index === targetIndex) return;
    const reordered = safeBanners.slice();
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setBusyId(moved.id);
    try {
      await reorderBannersBatch(reordered);
      await onRefresh();
      onToast('Updated banner display order.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reorder banners.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (banner: BannerItem) => {
    onAskConfirm({
      title: `Delete "${banner.title}"?`,
      message: 'This removes the promotional banner from Firestore immediately.',
      confirmLabel: 'Delete banner',
      danger: true,
      onConfirm: async () => {
        await deleteBanner(banner.id);
        await onRefresh();
        onToast(`Deleted banner "${banner.title}".`);
      },
    });
  };

  const draftStatus = getBannerStatus(draft, todayIst);
  const draftStatusMeta = STATUS_META[draftStatus];

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="cg-alert-error cg-alert-error--light" role="alert">
          {error}
        </div>
      )}

      <div
        className="cg-panel"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.1rem' }}>
            Promotional Offer Banners ({safeBanners.length} total · {liveCount} live)
          </h2>
          <p className="cg-field-hint">
            Up to 5 live banners are shown on the Home page (below the hero) and at the top of the Offers page. Dates are checked in Asia/Kolkata time (Today: {todayIst}).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a className="cg-btn cg-btn--sm" href="/" target="_blank" rel="noopener noreferrer">
            View Home
          </a>
          <a className="cg-btn cg-btn--sm" href="/offers" target="_blank" rel="noopener noreferrer">
            View Offers
          </a>
          <button type="button" className="cg-btn cg-btn--sm cg-btn--primary" onClick={openNewBanner}>
            + Add banner
          </button>
        </div>
      </div>

      {liveCount > 5 && (
        <div className="cg-alert-warn" role="status">
          You have {liveCount} live banners enabled. The storefront displays at most the first 5 live banners in display order.
        </div>
      )}

      {loading ? (
        <div className="cg-panel">
          <p className="cg-field-hint">Loading banners...</p>
        </div>
      ) : safeBanners.length === 0 ? (
        <div className="cg-empty">
          <h3>No promotional banners created yet</h3>
          <p>
            When no banners are live, the banner area stays completely hidden with zero empty space on the website. Add your first offer banner to highlight seasonal deals or launches.
          </p>
          <button type="button" className="cg-btn cg-btn--primary" onClick={openNewBanner}>
            + Add banner
          </button>
        </div>
      ) : (
        <div className="cg-banners-grid">
          {safeBanners.map((banner, idx) => {
            const status = getBannerStatus(banner, todayIst);
            const meta = STATUS_META[status];
            const daysLeft = status === 'live' ? getBannerDaysRemaining(banner, todayIst) : null;

            return (
              <article
                key={banner.id}
                className={`cg-banner-card${status === 'hidden' || status === 'expired' ? ' is-hidden-card' : ''}`}
              >
                <div className="cg-offer-card__head">
                  <span className="cg-drag-handle">#{idx + 1}</span>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    {daysLeft !== null && daysLeft >= 0 && daysLeft <= 3 && (
                      <span className="cg-badge cg-badge--warn">
                        {daysLeft === 0 ? 'Ends today' : `Ends in ${daysLeft}d`}
                      </span>
                    )}
                    <span className={`cg-badge ${meta.badgeClass}`}>{meta.label}</span>
                  </div>
                </div>

                <div className="cg-banner-card__media-pair">
                  <div className="cg-banner-media-slot cg-banner-media-slot--desktop">
                    {banner.desktopImg ? (
                      <img src={banner.desktopImg} alt={banner.alt || banner.title} />
                    ) : (
                      <span className="cg-field-hint">No desktop image</span>
                    )}
                    <span className="cg-banner-slot-tag">Desktop</span>
                  </div>
                  <div className="cg-banner-media-slot cg-banner-media-slot--mobile">
                    {banner.mobileImg || banner.desktopImg ? (
                      <img
                        src={banner.mobileImg || banner.desktopImg}
                        alt={banner.alt || banner.title}
                      />
                    ) : (
                      <span className="cg-field-hint">No mobile</span>
                    )}
                    <span className="cg-banner-slot-tag">
                      {banner.mobileImg ? 'Mobile' : 'Fallback'}
                    </span>
                  </div>
                </div>

                <div className="cg-offer-card__body">
                  <strong>{banner.title}</strong>
                  <span className="cg-field-hint">
                    Places: <strong>{formatBannerPlaces(banner)}</strong>
                  </span>
                  <span className="cg-field-hint">{formatBannerDates(banner)}</span>
                  <span className="cg-field-hint" style={{ wordBreak: 'break-word' }}>
                    Link: {banner.href}
                  </span>
                </div>

                <div className="cg-offer-card__foot">
                  <div className="cg-row-actions">
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={idx === 0 || busyId === banner.id}
                      aria-label={`Move ${banner.title} up`}
                      onClick={() => void handleMove(idx, idx - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={idx === safeBanners.length - 1 || busyId === banner.id}
                      aria-label={`Move ${banner.title} down`}
                      onClick={() => void handleMove(idx, idx + 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={busyId === banner.id}
                      onClick={() => void handleToggleEnabled(banner)}
                    >
                      {banner.enabled ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                  <div className="cg-row-actions">
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() => openDuplicateBanner(banner)}
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() => openEditBanner(banner)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm cg-btn--danger"
                      onClick={() => handleDelete(banner)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {drawerOpen && (
        <div
          className="cg-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cg-banner-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setDrawerOpen(false);
          }}
        >
          <form className="cg-drawer" onSubmit={(e) => void handleSave(e)} noValidate>
            <div className="cg-drawer__head">
              <h2 id="cg-banner-drawer-title">{isNew ? 'Add Banner' : 'Edit Banner'}</h2>
              <button
                type="button"
                className="cg-btn cg-btn--sm"
                disabled={saving}
                onClick={() => setDrawerOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="cg-drawer__body">
              <div className="cg-form-grid">
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-b-title">Internal Title *</label>
                  <input
                    id="cg-b-title"
                    type="text"
                    className="cg-input"
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Diwali Gaming PC Sale"
                  />
                  {errors.title && <span className="cg-field-err">{errors.title}</span>}
                </div>

                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-b-alt">Accessible Alt Text</label>
                  <input
                    id="cg-b-alt"
                    type="text"
                    className="cg-input"
                    value={draft.alt}
                    onChange={(e) => setDraft((prev) => ({ ...prev, alt: e.target.value }))}
                    placeholder="Describe the offer text in the banner image (defaults to title)"
                  />
                  {errors.alt && <span className="cg-field-err">{errors.alt}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-b-id">Document ID</label>
                  <input
                    id="cg-b-id"
                    type="text"
                    className="cg-input"
                    value={draft.id}
                    readOnly={!isNew}
                    placeholder="Auto-generated if left blank"
                    onChange={(e) => setDraft((prev) => ({ ...prev, id: e.target.value }))}
                  />
                  {errors.id && <span className="cg-field-err">{errors.id}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-b-order">Display Order</label>
                  <input
                    id="cg-b-order"
                    type="number"
                    className="cg-input tabular"
                    value={draft.order}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, order: Number(e.target.value) || 0 }))
                    }
                  />
                </div>

                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-b-href-select">Link Target *</label>
                  <select
                    id="cg-b-href-select"
                    className="cg-select"
                    value={customHrefMode ? '__custom__' : draft.href}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setCustomHrefMode(true);
                      } else {
                        setCustomHrefMode(false);
                        setDraft((prev) => ({ ...prev, href: val }));
                      }
                    }}
                  >
                    {BANNER_LINK_PRESETS.map((p) => (
                      <option key={p.href} value={p.href}>
                        {p.label} ({p.href})
                      </option>
                    ))}
                    <option value="__custom__">+ Custom site path or https:// URL...</option>
                  </select>
                  {customHrefMode && (
                    <input
                      id="cg-b-href-custom"
                      type="text"
                      className="cg-input"
                      placeholder="/offers, /shop?cat=gpu, or https://..."
                      value={draft.href}
                      onChange={(e) => setDraft((prev) => ({ ...prev, href: e.target.value }))}
                    />
                  )}
                  {errors.href && <span className="cg-field-err">{errors.href}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-b-start">Start Date (optional, IST)</label>
                  <div className="cg-inline-row">
                    <input
                      id="cg-b-start"
                      type="date"
                      className="cg-input"
                      style={{ flex: '1 1 9rem' }}
                      value={draft.startDate}
                      onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                    />
                    {draft.startDate && (
                      <button
                        type="button"
                        className="cg-btn cg-btn--sm"
                        onClick={() => setDraft((prev) => ({ ...prev, startDate: '' }))}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {errors.startDate && <span className="cg-field-err">{errors.startDate}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-b-end">End Date (optional, IST)</label>
                  <div className="cg-inline-row">
                    <input
                      id="cg-b-end"
                      type="date"
                      className="cg-input"
                      style={{ flex: '1 1 9rem' }}
                      value={draft.endDate}
                      onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                    />
                    {draft.endDate && (
                      <button
                        type="button"
                        className="cg-btn cg-btn--sm"
                        onClick={() => setDraft((prev) => ({ ...prev, endDate: '' }))}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {errors.endDate && <span className="cg-field-err">{errors.endDate}</span>}
                </div>

                <div className="cg-field cg-field--full">
                  <div className="cg-checks-row">
                    <label className="cg-check">
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                    <label className="cg-check">
                      <input
                        type="checkbox"
                        checked={draft.showOnHome}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, showOnHome: e.target.checked }))
                        }
                      />
                      <span>Show on Home page</span>
                    </label>
                    <label className="cg-check">
                      <input
                        type="checkbox"
                        checked={draft.showOnOffersPage}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, showOnOffersPage: e.target.checked }))
                        }
                      />
                      <span>Show on Offers page</span>
                    </label>
                  </div>
                </div>

                <ImageField
                  img={draft.desktopImg}
                  images={draft.desktopImg ? [draft.desktopImg] : []}
                  error={errors.desktopImg}
                  cloudinaryConfig={cloudinaryConfig}
                  singleMode
                  inputId="cg-b-desktop-img"
                  label="Desktop image URL *"
                  recommendedSize="1600 x 500 px"
                  maxDimension={1600}
                  hint="Wide banner shown on screens wider than 768 px."
                  onChange={(nextImg) => setDraft((prev) => ({ ...prev, desktopImg: nextImg }))}
                />

                <ImageField
                  img={draft.mobileImg}
                  images={draft.mobileImg ? [draft.mobileImg] : []}
                  error={errors.mobileImg}
                  cloudinaryConfig={cloudinaryConfig}
                  singleMode
                  inputId="cg-b-mobile-img"
                  label="Mobile image URL (optional)"
                  recommendedSize="800 x 800 px"
                  maxDimension={1200}
                  hint="Square banner shown on phones up to 768 px wide. Falls back to the desktop image if blank."
                  onChange={(nextImg) => setDraft((prev) => ({ ...prev, mobileImg: nextImg }))}
                />
              </div>

              <aside className="cg-preview-box">
                <div className="cg-label-row">
                  <strong>Live Banner Preview</strong>
                  <span className={`cg-badge ${draftStatusMeta.badgeClass}`}>
                    {draftStatusMeta.label}
                  </span>
                </div>

                <div style={{ display: 'grid', gap: '0.35rem' }}>
                  <span className="cg-field-hint">Desktop (1600 x 500 px ratio)</span>
                  <div className="cg-banner-media-slot cg-banner-media-slot--desktop" style={{ borderRadius: '0.5rem' }}>
                    {draft.desktopImg ? (
                      <img src={draft.desktopImg} alt={draft.alt || draft.title || 'Desktop banner'} />
                    ) : (
                      <span className="cg-field-hint">Desktop preview</span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gap: '0.35rem' }}>
                  <span className="cg-field-hint">Mobile (800 x 800 px ratio)</span>
                  <div
                    className="cg-banner-media-slot cg-banner-media-slot--mobile"
                    style={{ width: '9rem', borderRadius: '0.5rem' }}
                  >
                    {draft.mobileImg || draft.desktopImg ? (
                      <img
                        src={draft.mobileImg || draft.desktopImg}
                        alt={draft.alt || draft.title || 'Mobile banner'}
                      />
                    ) : (
                      <span className="cg-field-hint">Mobile preview</span>
                    )}
                  </div>
                </div>

                <div>
                  <strong>{draft.title || 'Untitled Banner'}</strong>
                  <p className="cg-field-hint" style={{ marginTop: '0.2rem' }}>
                    Places: {formatBannerPlaces(draft)}
                  </p>
                  <p className="cg-field-hint">{formatBannerDates(draft)}</p>
                  <p className="cg-field-hint" style={{ wordBreak: 'break-word' }}>
                    Link: {draft.href || '/offers'}
                  </p>
                </div>
              </aside>
            </div>

            <div className="cg-drawer__foot">
              <span className="cg-field-hint">
                Public banner cache refreshes within 2 minutes.
              </span>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button
                  type="button"
                  className="cg-btn"
                  disabled={saving}
                  onClick={() => setDrawerOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="cg-btn cg-btn--primary" disabled={saving}>
                  {saving ? 'Saving...' : isNew ? 'Create Banner' : 'Save Banner'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
