import React, { useEffect, useState } from 'react';
import { CloudinaryRuntimeConfig } from '../../config/images';
import {
  deleteOffer,
  reorderOffersBatch,
  saveOffer,
  toggleOfferVisibility,
} from '../../data/adminApi';
import { slugifyId } from '../../data/catalogHelpers';
import {
  OFFER_ICON_OPTIONS,
  OfferItem,
  SHOP_FILTER_PRESETS,
} from '../../data/siteDefaults';
import { normalizeOfferItem, validateOfferItem } from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';
import { ImageField } from '../components/ImageField';

interface OffersViewProps {
  offers: OfferItem[];
  loading: boolean;
  error?: string;
  cloudinaryConfig?: CloudinaryRuntimeConfig;
  addTrigger: number;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const FOCUS_PRESETS = [
  { label: 'Center (50% 50%)', value: '50% 50%' },
  { label: 'Top focus (50% 25%)', value: '50% 25%' },
  { label: 'Center-high (50% 42%)', value: '50% 42%' },
  { label: 'Lower-center (50% 55%)', value: '50% 55%' },
  { label: 'Bottom-right (80% 72%)', value: '80% 72%' },
];

export function OffersView({
  offers,
  loading,
  error,
  cloudinaryConfig,
  addTrigger,
  onRefresh,
  onAskConfirm,
  onToast,
}: OffersViewProps) {
  const safeOffers = Array.isArray(offers) ? offers : [];
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [editingOriginalCreatedAt, setEditingOriginalCreatedAt] = useState<unknown>(undefined);
  const [draft, setDraft] = useState<OfferItem>(() =>
    normalizeOfferItem({ href: '/shop?sort=discount', icon: 'tag', visible: true, order: 0 })
  );
  const [customHrefMode, setCustomHrefMode] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const presetHrefs = SHOP_FILTER_PRESETS.map((p) => p.href);

  const openNewOffer = () => {
    const nextOrder = safeOffers.length
      ? Math.max(...safeOffers.map((o) => Number(o.order) || 0)) + 1
      : 0;
    setIsNew(true);
    setEditingOriginalCreatedAt(undefined);
    setDraft(
      normalizeOfferItem({
        id: '',
        title: '',
        href: '/shop?sort=discount',
        img: '',
        objectPosition: '50% 50%',
        alt: '',
        icon: 'tag',
        visible: true,
        order: nextOrder,
      })
    );
    setCustomHrefMode(false);
    setErrors({});
    setDrawerOpen(true);
  };

  const openEditOffer = (offer: OfferItem) => {
    const clean = normalizeOfferItem(offer, offer.order);
    setIsNew(false);
    setEditingOriginalCreatedAt(offer.createdAt);
    setDraft(clean);
    setCustomHrefMode(!presetHrefs.includes(clean.href));
    setErrors({});
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (addTrigger > 0) {
      openNewOffer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTrigger]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedId = draft.id.trim() || slugifyId(draft.title || 'offer', 'offer');
    const candidate = normalizeOfferItem({
      ...draft,
      id: resolvedId,
      alt: (draft.alt || draft.title || '').trim(),
    });
    const valErrs = validateOfferItem(candidate);
    if (Object.keys(valErrs).length > 0) {
      setErrors(valErrs);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await saveOffer(candidate, isNew ? undefined : editingOriginalCreatedAt);
      setDrawerOpen(false);
      await onRefresh();
      onToast(`${isNew ? 'Created' : 'Saved'} offer "${candidate.title}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save offer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (offer: OfferItem) => {
    setBusyId(offer.id);
    try {
      await toggleOfferVisibility(offer.id, !offer.visible);
      await onRefresh();
      onToast(`"${offer.title}" is now ${!offer.visible ? 'visible' : 'hidden'} on /offers.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update visibility.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= safeOffers.length || index === targetIndex) return;
    const reordered = safeOffers.slice();
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setBusyId(moved.id);
    try {
      await reorderOffersBatch(reordered);
      await onRefresh();
      onToast('Updated offer display order.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reorder offers.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (offer: OfferItem) => {
    onAskConfirm({
      title: `Delete "${offer.title}"?`,
      message: 'This removes the offer card from Firestore immediately.',
      confirmLabel: 'Delete offer',
      danger: true,
      onConfirm: async () => {
        await deleteOffer(offer.id);
        await onRefresh();
        onToast(`Deleted offer "${offer.title}".`);
      },
    });
  };

  const presetLabel = (href: string) =>
    SHOP_FILTER_PRESETS.find((p) => p.href === href)?.label || href;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="cg-alert-error cg-alert-error--light" role="alert">
          {error}
        </div>
      )}

      <div className="cg-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '1.1rem' }}>Offers &amp; Deals Cards ({safeOffers.length})</h2>
          <p className="cg-field-hint">
            Drag cards or use the Up / Down buttons to change their display order on the Offers page.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a className="cg-btn cg-btn--sm" href="/offers" target="_blank" rel="noopener noreferrer">
            View Offers page
          </a>
          <button type="button" className="cg-btn cg-btn--sm cg-btn--primary" onClick={openNewOffer}>
            + Add offer
          </button>
        </div>
      </div>

      {loading ? (
        <div className="cg-panel">
          <p className="cg-field-hint">Loading offers...</p>
        </div>
      ) : safeOffers.length === 0 ? (
        <div className="cg-empty">
          <h3>No offers stored in Firestore yet</h3>
          <p>
            The public /offers page currently renders the 7 bundled starter offers. Use Settings -&gt; Import current data to copy them here, or add a custom offer above.
          </p>
          <button type="button" className="cg-btn cg-btn--primary" onClick={openNewOffer}>
            + Add offer
          </button>
        </div>
      ) : (
        <div className="cg-offers-grid">
          {safeOffers.map((offer, idx) => (
            <article
              key={offer.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIndex !== idx) setDragOverIndex(idx);
              }}
              onDragLeave={() => {
                if (dragOverIndex === idx) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const from = dragIndex;
                setDragIndex(null);
                setDragOverIndex(null);
                if (from !== null && from !== idx) {
                  void handleMove(from, idx);
                }
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`cg-offer-card${!offer.visible ? ' is-hidden-card' : ''}${dragOverIndex === idx ? ' is-drag-over' : ''}`}
            >
              <div className="cg-offer-card__head">
                <span className="cg-drag-handle" title="Drag to reorder">
                  ⋮⋮ #{idx + 1}
                </span>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <span className={`cg-badge ${offer.visible ? 'cg-badge--ok' : 'cg-badge--muted'}`}>
                    {offer.visible ? 'Visible' : 'Hidden'}
                  </span>
                </div>
              </div>

              <div className="cg-offer-card__media">
                {offer.img ? (
                  <img
                    src={offer.img}
                    alt={offer.alt || offer.title}
                    style={{ objectPosition: offer.objectPosition || '50% 50%' }}
                  />
                ) : (
                  <span className="cg-field-hint">No image set</span>
                )}
              </div>

              <div className="cg-offer-card__body">
                <strong>{offer.title}</strong>
                <span className="cg-field-hint" style={{ wordBreak: 'break-word' }}>
                  Target: {presetLabel(offer.href)}
                </span>
                <span className="cg-field-hint">ID: {offer.id}</span>
              </div>

              <div className="cg-offer-card__foot">
                <div className="cg-row-actions">
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm"
                    disabled={idx === 0 || busyId === offer.id}
                    aria-label={`Move ${offer.title} up`}
                    onClick={() => void handleMove(idx, idx - 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm"
                    disabled={idx === safeOffers.length - 1 || busyId === offer.id}
                    aria-label={`Move ${offer.title} down`}
                    onClick={() => void handleMove(idx, idx + 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm"
                    disabled={busyId === offer.id}
                    onClick={() => void handleToggleVisible(offer)}
                  >
                    {offer.visible ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div className="cg-row-actions">
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm"
                    onClick={() => openEditOffer(offer)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm cg-btn--danger"
                    onClick={() => handleDelete(offer)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {drawerOpen && (
        <div
          className="cg-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cg-offer-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setDrawerOpen(false);
          }}
        >
          <form className="cg-drawer" onSubmit={(e) => void handleSave(e)}>
            <div className="cg-drawer__head">
              <h2 id="cg-offer-drawer-title">{isNew ? 'Add Offer' : 'Edit Offer'}</h2>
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
                  <label htmlFor="cg-o-title">Offer Title *</label>
                  <input
                    id="cg-o-title"
                    type="text"
                    className="cg-input"
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Gaming PC Offers"
                  />
                  {errors.title && <span className="cg-field-err">{errors.title}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-o-id">Document ID</label>
                  <input
                    id="cg-o-id"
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
                  <label htmlFor="cg-o-order">Display Order</label>
                  <input
                    id="cg-o-order"
                    type="number"
                    className="cg-input tabular"
                    value={draft.order}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, order: Number(e.target.value) || 0 }))
                    }
                  />
                </div>

                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-o-href-select">Link Target *</label>
                  <select
                    id="cg-o-href-select"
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
                    {SHOP_FILTER_PRESETS.map((p) => (
                      <option key={p.href} value={p.href}>
                        {p.label}
                      </option>
                    ))}
                    <option value="__custom__">+ Custom URL / path...</option>
                  </select>
                  {customHrefMode && (
                    <input
                      type="text"
                      className="cg-input"
                      placeholder="/shop?cat=gpu or /build"
                      value={draft.href}
                      onChange={(e) => setDraft((prev) => ({ ...prev, href: e.target.value }))}
                    />
                  )}
                  {errors.href && <span className="cg-field-err">{errors.href}</span>}
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-o-icon">Badge Icon</label>
                  <select
                    id="cg-o-icon"
                    className="cg-select"
                    value={draft.icon}
                    onChange={(e) => setDraft((prev) => ({ ...prev, icon: e.target.value }))}
                  >
                    {OFFER_ICON_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cg-field">
                  <label htmlFor="cg-o-pos">Image Focus (object-position)</label>
                  <select
                    id="cg-o-pos"
                    className="cg-select"
                    value={
                      FOCUS_PRESETS.some((p) => p.value === draft.objectPosition)
                        ? draft.objectPosition
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        setDraft((prev) => ({ ...prev, objectPosition: e.target.value }));
                      }
                    }}
                  >
                    {FOCUS_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                    <option value="__custom__">Custom ({draft.objectPosition})</option>
                  </select>
                </div>

                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-o-alt">Image Alt Text</label>
                  <input
                    id="cg-o-alt"
                    type="text"
                    className="cg-input"
                    value={draft.alt}
                    onChange={(e) => setDraft((prev) => ({ ...prev, alt: e.target.value }))}
                    placeholder="Short accessible image description"
                  />
                </div>

                <div className="cg-field cg-field--full">
                  <label className="cg-check">
                    <input
                      type="checkbox"
                      checked={draft.visible}
                      onChange={(e) => setDraft((prev) => ({ ...prev, visible: e.target.checked }))}
                    />
                    <span>Visible on /offers page</span>
                  </label>
                </div>

                <ImageField
                  img={draft.img}
                  images={draft.img ? [draft.img] : []}
                  error={errors.img}
                  cloudinaryConfig={cloudinaryConfig}
                  singleMode
                  label="Offer banner image URL *"
                  onChange={(nextImg) => setDraft((prev) => ({ ...prev, img: nextImg }))}
                />
              </div>

              <aside className="cg-preview-box">
                <strong>Live Offer Preview</strong>
                <div className="cg-offer-card__media" style={{ borderRadius: '0.625rem' }}>
                  {draft.img ? (
                    <img
                      src={draft.img}
                      alt={draft.alt || draft.title || 'Offer preview'}
                      style={{ objectPosition: draft.objectPosition || '50% 50%' }}
                    />
                  ) : (
                    <span className="cg-field-hint">Image preview</span>
                  )}
                </div>
                <div>
                  <strong>{draft.title || 'Untitled Offer'}</strong>
                  <p className="cg-field-hint" style={{ marginTop: '0.25rem' }}>
                    {draft.href || '/shop?sort=discount'}
                  </p>
                </div>
              </aside>
            </div>

            <div className="cg-drawer__foot">
              <span className="cg-field-hint">Public /offers page cache refreshes within 2 minutes.</span>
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
                  {saving ? 'Saving...' : isNew ? 'Create Offer' : 'Save Offer'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
