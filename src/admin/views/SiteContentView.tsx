import React, { useEffect, useState } from 'react';
import { saveSiteContentDoc, saveSiteSettingsDoc } from '../../data/adminApi';
import {
  AboutContent,
  ContactContent,
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_HOME_CONTENT,
  DEFAULT_OFFERS_CONTENT,
  DEFAULT_SITE_SETTINGS,
  HomeContent,
  OffersContent,
  SeoPageKey,
  SiteContentBundle,
  SiteSettings,
} from '../../data/siteDefaults';
import {
  normalizeAboutContent,
  normalizeContactContent,
  normalizeHomeContent,
  normalizeOffersContent,
} from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';

type ContentTabKey = 'home' | 'about' | 'contact' | 'offers';

interface SiteContentViewProps {
  content: SiteContentBundle;
  settings: SiteSettings;
  loading: boolean;
  error?: string;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const TAB_INFO: Record<ContentTabKey, { label: string; viewPath: string }> = {
  home: { label: 'Home', viewPath: '/' },
  about: { label: 'About', viewPath: '/about' },
  contact: { label: 'Contact', viewPath: '/contact' },
  offers: { label: 'Offers page', viewPath: '/offers' },
};

const ICON_OPTIONS = [
  'checkcircle',
  'cpu',
  'tag',
  'receipt',
  'wrench',
  'shield',
  'box',
  'truck',
  'headset',
  'heart',
  'bolt',
  'star',
  'cart',
];

function SeoFieldsPanel({
  pageLabel,
  title,
  description,
  onChangeTitle,
  onChangeDescription,
}: {
  pageLabel: string;
  title: string;
  description: string;
  onChangeTitle: (v: string) => void;
  onChangeDescription: (v: string) => void;
}) {
  return (
    <section className="cg-panel cg-form-grid">
      <div className="cg-field cg-field--full">
        <h3 style={{ fontSize: '1.05rem' }}>Browser Title &amp; Meta Description ({pageLabel})</h3>
        <p className="cg-field-hint">
          Shown in browser tabs and search results for this page.
        </p>
      </div>
      <div className="cg-field cg-field--full">
        <div className="cg-label-row">
          <label htmlFor="cg-sc-seo-title">Page Title</label>
          <span className={`cg-char-count${title.length > 65 ? ' is-warn' : ''}`}>
            {title.length} / 65 chars recommended
          </span>
        </div>
        <input
          id="cg-sc-seo-title"
          type="text"
          className="cg-input"
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
        />
      </div>
      <div className="cg-field cg-field--full">
        <div className="cg-label-row">
          <label htmlFor="cg-sc-seo-desc">Meta Description</label>
          <span className={`cg-char-count${description.length > 160 ? ' is-warn' : ''}`}>
            {description.length} / 160 chars recommended
          </span>
        </div>
        <textarea
          id="cg-sc-seo-desc"
          className="cg-textarea"
          style={{ minHeight: '4.5rem' }}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
        />
      </div>
    </section>
  );
}

function StringListEditor({
  title,
  hint,
  items,
  itemLabel,
  multiline,
  onChange,
}: {
  title: string;
  hint?: string;
  items: string[];
  itemLabel: string;
  multiline?: boolean;
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="cg-field cg-field--full" style={{ gap: '0.65rem' }}>
      <div className="cg-label-row">
        <label>{title}</label>
        <button
          type="button"
          className="cg-btn cg-btn--sm"
          onClick={() => onChange([...items, ''])}
        >
          + Add {itemLabel}
        </button>
      </div>
      {hint && <span className="cg-field-hint">{hint}</span>}
      <div style={{ display: 'grid', gap: '0.5rem' }}>
        {items.map((val, idx) => (
          <div key={idx} style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
            {multiline ? (
              <textarea
                className="cg-textarea"
                style={{ minHeight: '4rem' }}
                value={val}
                aria-label={`${itemLabel} ${idx + 1}`}
                onChange={(e) => {
                  const copy = items.slice();
                  copy[idx] = e.target.value;
                  onChange(copy);
                }}
              />
            ) : (
              <input
                type="text"
                className="cg-input"
                value={val}
                aria-label={`${itemLabel} ${idx + 1}`}
                onChange={(e) => {
                  const copy = items.slice();
                  copy[idx] = e.target.value;
                  onChange(copy);
                }}
              />
            )}
            <button
              type="button"
              className="cg-btn cg-btn--sm cg-btn--danger"
              disabled={items.length <= 1}
              aria-label={`Remove ${itemLabel} ${idx + 1}`}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SiteContentView({
  content,
  settings,
  loading,
  error,
  onRefresh,
  onAskConfirm,
  onToast,
}: SiteContentViewProps) {
  const [subTab, setSubTab] = useState<ContentTabKey>('home');
  const [homeDraft, setHomeDraft] = useState<HomeContent>(() => content.home);
  const [aboutDraft, setAboutDraft] = useState<AboutContent>(() => content.about);
  const [contactDraft, setContactDraft] = useState<ContactContent>(() => content.contact);
  const [offersDraft, setOffersDraft] = useState<OffersContent>(() => content.offers);
  const [seoDraft, setSeoDraft] = useState<SiteSettings['seo']>(() => settings.seo);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHomeDraft(content.home);
    setAboutDraft(content.about);
    setContactDraft(content.contact);
    setOffersDraft(content.offers);
  }, [content]);

  useEffect(() => {
    setSeoDraft(settings.seo);
  }, [settings]);

  const activeTabInfo = TAB_INFO[subTab];

  const handleSaveTab = async () => {
    setSaving(true);
    try {
      const seoKey: SeoPageKey = subTab;
      const nextSettings: SiteSettings = {
        ...settings,
        seo: {
          ...settings.seo,
          [seoKey]: seoDraft[seoKey],
        },
      };

      if (subTab === 'home') {
        await saveSiteContentDoc('home', normalizeHomeContent(homeDraft));
        await saveSiteSettingsDoc(nextSettings);
      } else if (subTab === 'about') {
        await saveSiteContentDoc('about', normalizeAboutContent(aboutDraft));
        await saveSiteSettingsDoc(nextSettings);
      } else if (subTab === 'contact') {
        const cleanContact = normalizeContactContent(contactDraft);
        await saveSiteContentDoc('contact', cleanContact);
        await saveSiteSettingsDoc({
          ...nextSettings,
          phones: cleanContact.phones,
          email: cleanContact.email,
        });
      } else {
        await saveSiteContentDoc('offers', normalizeOffersContent(offersDraft));
        await saveSiteSettingsDoc(nextSettings);
      }

      await onRefresh();
      onToast(`Saved "${activeTabInfo.label}" content.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save site content.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetTab = () => {
    onAskConfirm({
      title: `Reset "${activeTabInfo.label}" to default?`,
      message: `This restores the original bundled text and SEO title/description for the ${activeTabInfo.label} page and saves it to Firestore.`,
      confirmLabel: 'Reset to default',
      danger: true,
      onConfirm: async () => {
        const seoKey: SeoPageKey = subTab;
        const nextSettings: SiteSettings = {
          ...settings,
          seo: {
            ...settings.seo,
            [seoKey]: { ...DEFAULT_SITE_SETTINGS.seo[seoKey] },
          },
        };

        if (subTab === 'home') {
          setHomeDraft(DEFAULT_HOME_CONTENT);
          await saveSiteContentDoc('home', DEFAULT_HOME_CONTENT);
          await saveSiteSettingsDoc(nextSettings);
        } else if (subTab === 'about') {
          setAboutDraft(DEFAULT_ABOUT_CONTENT);
          await saveSiteContentDoc('about', DEFAULT_ABOUT_CONTENT);
          await saveSiteSettingsDoc(nextSettings);
        } else if (subTab === 'contact') {
          setContactDraft(DEFAULT_CONTACT_CONTENT);
          await saveSiteContentDoc('contact', DEFAULT_CONTACT_CONTENT);
          await saveSiteSettingsDoc({
            ...nextSettings,
            phones: DEFAULT_CONTACT_CONTENT.phones,
            email: DEFAULT_CONTACT_CONTENT.email,
          });
        } else {
          setOffersDraft(DEFAULT_OFFERS_CONTENT);
          await saveSiteContentDoc('offers', DEFAULT_OFFERS_CONTENT);
          await saveSiteSettingsDoc(nextSettings);
        }

        await onRefresh();
        onToast(`Reset "${activeTabInfo.label}" to default.`);
      },
    });
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="cg-alert-error cg-alert-error--light" role="alert">
          {error}
        </div>
      )}

      <div className="cg-panel" style={{ display: 'grid', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="cg-slot-tabs" role="tablist" aria-label="Site content pages">
            {(['home', 'about', 'contact', 'offers'] as ContentTabKey[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={subTab === key}
                className={`cg-tab${subTab === key ? ' is-active' : ''}`}
                onClick={() => setSubTab(key)}
              >
                {TAB_INFO[key].label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <a
              className="cg-btn cg-btn--sm"
              href={activeTabInfo.viewPath}
              target="_blank"
              rel="noopener noreferrer"
            >
              View page
            </a>
            <button
              type="button"
              className="cg-btn cg-btn--sm cg-btn--danger"
              disabled={saving || loading}
              onClick={handleResetTab}
            >
              Reset to default
            </button>
            <button
              type="button"
              className="cg-btn cg-btn--sm cg-btn--primary"
              disabled={saving || loading}
              onClick={() => void handleSaveTab()}
            >
              {saving ? 'Saving...' : `Save ${activeTabInfo.label}`}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="cg-panel">
          <p className="cg-field-hint">Loading site content...</p>
        </div>
      ) : (
        <>
          {subTab === 'home' && (
            <div style={{ display: 'grid', gap: '1.1rem' }}>
              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Announcement Bar</h3>
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-h-announce">Announcement Bar Text</label>
                  <input
                    id="cg-h-announce"
                    type="text"
                    className="cg-input"
                    value={homeDraft.announcementBar}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, announcementBar: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Hero Banner</h3>
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-h-eyebrow">Eyebrow Tagline</label>
                  <input
                    id="cg-h-eyebrow"
                    type="text"
                    className="cg-input"
                    value={homeDraft.heroEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, heroEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-h-title">Hero Headline</label>
                  <input
                    id="cg-h-title"
                    type="text"
                    className="cg-input"
                    value={homeDraft.heroTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, heroTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-h-sub">Hero Description</label>
                  <textarea
                    id="cg-h-sub"
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={homeDraft.heroSubtitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label htmlFor="cg-h-cta1">Primary Button Text</label>
                  <input
                    id="cg-h-cta1"
                    type="text"
                    className="cg-input"
                    value={homeDraft.heroPrimaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label htmlFor="cg-h-cta2">Secondary Button Text</label>
                  <input
                    id="cg-h-cta2"
                    type="text"
                    className="cg-input"
                    value={homeDraft.heroSecondaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, heroSecondaryCta: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>PC Finder</h3>
                <div className="cg-field">
                  <label htmlFor="cg-h-feyebrow">Eyebrow</label>
                  <input
                    id="cg-h-feyebrow"
                    type="text"
                    className="cg-input"
                    value={homeDraft.finderEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, finderEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label htmlFor="cg-h-ftitle">Heading</label>
                  <input
                    id="cg-h-ftitle"
                    type="text"
                    className="cg-input"
                    value={homeDraft.finderTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, finderTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label htmlFor="cg-h-fdesc">Description</label>
                  <textarea
                    id="cg-h-fdesc"
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={homeDraft.finderDescription}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, finderDescription: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label htmlFor="cg-h-fcta1">Primary Link Text</label>
                  <input
                    id="cg-h-fcta1"
                    type="text"
                    className="cg-input"
                    value={homeDraft.finderPrimaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, finderPrimaryCta: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label htmlFor="cg-h-fcta2">Quotation Link Text</label>
                  <input
                    id="cg-h-fcta2"
                    type="text"
                    className="cg-input"
                    value={homeDraft.finderSecondaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, finderSecondaryCta: e.target.value }))}
                  />
                </div>
                <StringListEditor
                  title="PC Finder Proof Points"
                  items={homeDraft.finderProofPoints}
                  itemLabel="point"
                  onChange={(next) => setHomeDraft((p) => ({ ...p, finderProofPoints: next }))}
                />
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Shop by category</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.categoriesEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, categoriesEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.categoriesTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, categoriesTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Link Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.categoriesLinkText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, categoriesLinkText: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Best sellers</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.bestEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, bestEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.bestTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, bestTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Subtitle</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.bestSubtitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, bestSubtitle: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Latest Offers</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.dealsEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, dealsEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.dealsTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, dealsTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Subtitle</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.dealsSubtitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, dealsSubtitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Link Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.dealsLinkText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, dealsLinkText: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Custom PC Builder (Customized Intel &amp; AMD PC Builds)</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.builderEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, builderEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.builderTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, builderTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Description</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={homeDraft.builderDescription}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, builderDescription: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Primary CTA</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.builderPrimaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, builderPrimaryCta: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Secondary CTA</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.builderSecondaryCta}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, builderSecondaryCta: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Our Specialities</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.specialitiesEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, specialitiesEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.specialitiesTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, specialitiesTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Description</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4rem' }}
                    value={homeDraft.specialitiesDescription}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, specialitiesDescription: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full" style={{ gap: '0.6rem' }}>
                  <div className="cg-label-row">
                    <label>Speciality Cards</label>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() =>
                        setHomeDraft((p) => ({
                          ...p,
                          specialities: [...p.specialities, { icon: 'checkcircle', title: '' }],
                        }))
                      }
                    >
                      + Add speciality
                    </button>
                  </div>
                  {homeDraft.specialities.map((sp, idx) => (
                    <div key={idx} className="cg-inline-row">
                      <select
                        className="cg-select"
                        style={{ maxWidth: '10rem' }}
                        value={sp.icon}
                        onChange={(e) => {
                          const next = homeDraft.specialities.slice();
                          next[idx] = { ...sp, icon: e.target.value };
                          setHomeDraft((p) => ({ ...p, specialities: next }));
                        }}
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic} value={ic}>{ic}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="cg-input"
                        value={sp.title}
                        onChange={(e) => {
                          const next = homeDraft.specialities.slice();
                          next[idx] = { ...sp, title: e.target.value };
                          setHomeDraft((p) => ({ ...p, specialities: next }));
                        }}
                      />
                      <button
                        type="button"
                        className="cg-btn cg-btn--sm cg-btn--danger"
                        disabled={homeDraft.specialities.length <= 1}
                        onClick={() =>
                          setHomeDraft((p) => ({
                            ...p,
                            specialities: p.specialities.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Split the cost (EMI Calculator)</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.emiEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, emiEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.emiTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, emiTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Subtitle</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.emiSubtitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, emiSubtitle: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>From cart to your desk (How It Works)</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.stepsEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, stepsEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.stepsTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, stepsTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full" style={{ gap: '0.6rem' }}>
                  <label>Process Steps</label>
                  {homeDraft.steps.map((st, idx) => (
                    <div key={idx} className="cg-inline-row">
                      <select
                        className="cg-select"
                        style={{ maxWidth: '9rem' }}
                        value={st.icon}
                        onChange={(e) => {
                          const next = homeDraft.steps.slice();
                          next[idx] = { ...st, icon: e.target.value };
                          setHomeDraft((p) => ({ ...p, steps: next }));
                        }}
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic} value={ic}>{ic}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="cg-input"
                        style={{ maxWidth: '12rem' }}
                        placeholder="Step title"
                        value={st.title}
                        onChange={(e) => {
                          const next = homeDraft.steps.slice();
                          next[idx] = { ...st, title: e.target.value };
                          setHomeDraft((p) => ({ ...p, steps: next }));
                        }}
                      />
                      <input
                        type="text"
                        className="cg-input"
                        placeholder="Step description"
                        value={st.text}
                        onChange={(e) => {
                          const next = homeDraft.steps.slice();
                          next[idx] = { ...st, text: e.target.value };
                          setHomeDraft((p) => ({ ...p, steps: next }));
                        }}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Brands we stock &amp; Recently viewed</h3>
                <div className="cg-field">
                  <label>Brands Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.brandsEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, brandsEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Brands Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.brandsTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, brandsTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Recently Viewed Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.recentEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, recentEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Recently Viewed Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.recentTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, recentTitle: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Questions people ask (FAQ)</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Subtitle</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqSubtitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqSubtitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Closing Lead-in</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqClosingPrefix}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqClosingPrefix: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Closing WhatsApp Link Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqClosingWaText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqClosingWaText: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Closing Contact Link Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.faqClosingContactText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, faqClosingContactText: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full" style={{ gap: '0.75rem' }}>
                  <div className="cg-label-row">
                    <label>FAQ Items</label>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() =>
                        setHomeDraft((p) => ({
                          ...p,
                          faq: [...p.faq, { q: '', a: '' }],
                        }))
                      }
                    >
                      + Add FAQ
                    </button>
                  </div>
                  {homeDraft.faq.map((item, idx) => (
                    <div key={idx} className="cg-faq-editor-row">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <strong>Question #{idx + 1}</strong>
                        <button
                          type="button"
                          className="cg-btn cg-btn--sm cg-btn--danger"
                          disabled={homeDraft.faq.length <= 1}
                          onClick={() =>
                            setHomeDraft((p) => ({
                              ...p,
                              faq: p.faq.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        className="cg-input"
                        placeholder="Question"
                        value={item.q}
                        onChange={(e) => {
                          const next = homeDraft.faq.slice();
                          next[idx] = { ...item, q: e.target.value };
                          setHomeDraft((p) => ({ ...p, faq: next }));
                        }}
                      />
                      <textarea
                        className="cg-textarea"
                        style={{ minHeight: '4rem' }}
                        placeholder="Answer"
                        value={item.a}
                        onChange={(e) => {
                          const next = homeDraft.faq.slice();
                          next[idx] = { ...item, a: e.target.value };
                          setHomeDraft((p) => ({ ...p, faq: next }));
                        }}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Not sure which PC to pick? (Bottom CTA Band)</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.ctaEyebrow}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, ctaEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.ctaTitle}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, ctaTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Description</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4rem' }}
                    value={homeDraft.ctaDescription}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, ctaDescription: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Primary CTA</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.ctaPrimaryText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, ctaPrimaryText: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Secondary CTA</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={homeDraft.ctaSecondaryText}
                    onChange={(e) => setHomeDraft((p) => ({ ...p, ctaSecondaryText: e.target.value }))}
                  />
                </div>
              </section>

              <SeoFieldsPanel
                pageLabel="Home Page"
                title={seoDraft.home.title}
                description={seoDraft.home.description}
                onChangeTitle={(v) =>
                  setSeoDraft((p) => ({ ...p, home: { ...p.home, title: v } }))
                }
                onChangeDescription={(v) =>
                  setSeoDraft((p) => ({ ...p, home: { ...p.home, description: v } }))
                }
              />
            </div>
          )}

          {subTab === 'about' && (
            <div style={{ display: 'grid', gap: '1.1rem' }}>
              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>About Us Intro</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.eyebrow}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.heading}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, heading: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Intro Paragraph</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={aboutDraft.intro}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, intro: e.target.value }))}
                  />
                </div>
                <StringListEditor
                  title="Story Paragraphs"
                  items={aboutDraft.storyParagraphs}
                  itemLabel="paragraph"
                  multiline
                  onChange={(next) => setAboutDraft((p) => ({ ...p, storyParagraphs: next }))}
                />
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Store Highlights &amp; Stress-Test Bench Check</h3>
                <div className="cg-field">
                  <label>Highlight 1 Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight1Title}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight1Title: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Highlight 1 Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight1Text}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight1Text: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Highlight 2 Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight2Title}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight2Title: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Highlight 2 Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight2Text}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight2Text: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Highlight 3 Badge</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight3Badge}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight3Badge: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Highlight 3 Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight3Title}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight3Title: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Highlight 3 Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.highlight3Text}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, highlight3Text: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Stress-Test Sheet Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.testSheetTitle}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, testSheetTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Stress-Test Sheet Subtitle</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.testSheetMeta}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, testSheetMeta: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Our Vision &amp; Our Mission</h3>
                <div className="cg-field">
                  <label>Vision Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.visionTitle}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, visionTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Mission Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.missionTitle}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, missionTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Our Vision Text</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '5rem' }}
                    value={aboutDraft.visionText}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, visionText: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Our Mission Text</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '5rem' }}
                    value={aboutDraft.missionText}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, missionText: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Our Core Values &amp; Visit Banner</h3>
                <div className="cg-field">
                  <label>Core Values Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.coreValuesEyebrow}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, coreValuesEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Core Values Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.coreValuesTitle}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, coreValuesTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full" style={{ gap: '0.6rem' }}>
                  <div className="cg-label-row">
                    <label>Core Values List</label>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() =>
                        setAboutDraft((p) => ({
                          ...p,
                          coreValues: [...p.coreValues, { icon: 'star', title: '' }],
                        }))
                      }
                    >
                      + Add value
                    </button>
                  </div>
                  {aboutDraft.coreValues.map((cv, idx) => (
                    <div key={idx} className="cg-inline-row">
                      <select
                        className="cg-select"
                        style={{ maxWidth: '10rem' }}
                        value={cv.icon}
                        onChange={(e) => {
                          const next = aboutDraft.coreValues.slice();
                          next[idx] = { ...cv, icon: e.target.value };
                          setAboutDraft((p) => ({ ...p, coreValues: next }));
                        }}
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic} value={ic}>{ic}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="cg-input"
                        value={cv.title}
                        onChange={(e) => {
                          const next = aboutDraft.coreValues.slice();
                          next[idx] = { ...cv, title: e.target.value };
                          setAboutDraft((p) => ({ ...p, coreValues: next }));
                        }}
                      />
                      <button
                        type="button"
                        className="cg-btn cg-btn--sm cg-btn--danger"
                        disabled={aboutDraft.coreValues.length <= 1}
                        onClick={() =>
                          setAboutDraft((p) => ({
                            ...p,
                            coreValues: p.coreValues.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="cg-field">
                  <label>Visit Banner Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.visitEyebrow}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, visitEyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Visit Banner Suffix</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={aboutDraft.visitSuffix}
                    onChange={(e) => setAboutDraft((p) => ({ ...p, visitSuffix: e.target.value }))}
                  />
                </div>
              </section>

              <SeoFieldsPanel
                pageLabel="About Us Page"
                title={seoDraft.about.title}
                description={seoDraft.about.description}
                onChangeTitle={(v) =>
                  setSeoDraft((p) => ({ ...p, about: { ...p.about, title: v } }))
                }
                onChangeDescription={(v) =>
                  setSeoDraft((p) => ({ ...p, about: { ...p.about, description: v } }))
                }
              />
            </div>
          )}

          {subTab === 'contact' && (
            <div style={{ display: 'grid', gap: '1.1rem' }}>
              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Contact Header</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.eyebrow}
                    onChange={(e) => setContactDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.heading}
                    onChange={(e) => setContactDraft((p) => ({ ...p, heading: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Intro</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={contactDraft.intro}
                    onChange={(e) => setContactDraft((p) => ({ ...p, intro: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Business Card &amp; Address</h3>
                <div className="cg-field">
                  <label>Business Name</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.businessName}
                    onChange={(e) => setContactDraft((p) => ({ ...p, businessName: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Registration Line</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.registrationLine}
                    onChange={(e) => setContactDraft((p) => ({ ...p, registrationLine: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Owner</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.owner}
                    onChange={(e) => setContactDraft((p) => ({ ...p, owner: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>GSTIN</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.gstin}
                    onChange={(e) => setContactDraft((p) => ({ ...p, gstin: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Address Section Title</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.addressTitle}
                    onChange={(e) => setContactDraft((p) => ({ ...p, addressTitle: e.target.value }))}
                  />
                </div>
                <StringListEditor
                  title="Address Lines"
                  items={contactDraft.addressLines}
                  itemLabel="line"
                  onChange={(next) => setContactDraft((p) => ({ ...p, addressLines: next }))}
                />
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Phones, Email, Delivery &amp; Social</h3>
                <div className="cg-field">
                  <label>Phones Label</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.phonesTitle}
                    onChange={(e) => setContactDraft((p) => ({ ...p, phonesTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Email Label</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.emailTitle}
                    onChange={(e) => setContactDraft((p) => ({ ...p, emailTitle: e.target.value }))}
                  />
                </div>
                <StringListEditor
                  title="Phone Numbers (synced with Store Settings)"
                  items={contactDraft.phones}
                  itemLabel="phone number"
                  onChange={(next) => setContactDraft((p) => ({ ...p, phones: next }))}
                />
                <div className="cg-field">
                  <label>Email Address (synced with Store Settings)</label>
                  <input
                    type="email"
                    className="cg-input"
                    value={contactDraft.email}
                    onChange={(e) => setContactDraft((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Delivery Line</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.deliveryLine}
                    onChange={(e) => setContactDraft((p) => ({ ...p, deliveryLine: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Social Handle Line</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.socialHandle}
                    onChange={(e) => setContactDraft((p) => ({ ...p, socialHandle: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Contact Form</h3>
                <div className="cg-field">
                  <label>Form Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.formTitle}
                    onChange={(e) => setContactDraft((p) => ({ ...p, formTitle: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Form Helper Note</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={contactDraft.formNote}
                    onChange={(e) => setContactDraft((p) => ({ ...p, formNote: e.target.value }))}
                  />
                </div>
              </section>

              <SeoFieldsPanel
                pageLabel="Contact Us Page"
                title={seoDraft.contact.title}
                description={seoDraft.contact.description}
                onChangeTitle={(v) =>
                  setSeoDraft((p) => ({ ...p, contact: { ...p.contact, title: v } }))
                }
                onChangeDescription={(v) =>
                  setSeoDraft((p) => ({ ...p, contact: { ...p.contact, description: v } }))
                }
              />
            </div>
          )}

          {subTab === 'offers' && (
            <div style={{ display: 'grid', gap: '1.1rem' }}>
              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Offers Page Header</h3>
                <div className="cg-field">
                  <label>Eyebrow</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={offersDraft.eyebrow}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Heading</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={offersDraft.heading}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, heading: e.target.value }))}
                  />
                </div>
                <div className="cg-field cg-field--full">
                  <label>Intro</label>
                  <textarea
                    className="cg-textarea"
                    style={{ minHeight: '4.5rem' }}
                    value={offersDraft.intro}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, intro: e.target.value }))}
                  />
                </div>
              </section>

              <section className="cg-panel cg-form-grid">
                <h3 className="cg-field--full" style={{ fontSize: '1.05rem' }}>Closing Call-to-Action Line</h3>
                <div className="cg-field cg-field--full">
                  <label>Closing Line</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={offersDraft.closingLine}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, closingLine: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Primary CTA Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={offersDraft.closingPrimaryCta}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, closingPrimaryCta: e.target.value }))}
                  />
                </div>
                <div className="cg-field">
                  <label>Secondary CTA Text</label>
                  <input
                    type="text"
                    className="cg-input"
                    value={offersDraft.closingSecondaryCta}
                    onChange={(e) => setOffersDraft((p) => ({ ...p, closingSecondaryCta: e.target.value }))}
                  />
                </div>
              </section>

              <SeoFieldsPanel
                pageLabel="Offers Page"
                title={seoDraft.offers.title}
                description={seoDraft.offers.description}
                onChangeTitle={(v) =>
                  setSeoDraft((p) => ({ ...p, offers: { ...p.offers, title: v } }))
                }
                onChangeDescription={(v) =>
                  setSeoDraft((p) => ({ ...p, offers: { ...p.offers, description: v } }))
                }
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
