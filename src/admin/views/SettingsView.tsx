import React, { useEffect, useRef, useState } from 'react';
import {
  AdminUserRecord,
  addAdminEditor,
  exportFullBackupJson,
  fetchAdmins,
  importSeedDataToFirestore,
  removeAdminEditor,
  restoreBackupToFirestore,
  saveSiteContentDoc,
  saveSiteSettingsDoc,
} from '../../data/adminApi';
import { OWNER_EMAILS } from '../../config/firebase';
import {
  ContactContent,
  SEO_PAGE_META,
  SeoPageKey,
  SiteSettings,
} from '../../data/siteDefaults';
import {
  BackupPreviewSummary,
  extractYoutubeIdFromUrl,
  normalizeContactContent,
  normalizeSiteSettings,
  parseAndValidateBackupJson,
} from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';

interface SettingsViewProps {
  currentAdmin: AdminUserRecord;
  existingProductCount: number;
  existingPartCount: number;
  existingOfferCount: number;
  settings: SiteSettings;
  contactContent: ContactContent;
  onRefreshAll: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

export function SettingsView({
  currentAdmin,
  existingProductCount,
  existingPartCount,
  existingOfferCount,
  settings,
  contactContent,
  onRefreshAll,
  onAskConfirm,
  onToast,
}: SettingsViewProps) {
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(true);
  const [adminsError, setAdminsError] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  const [siteDraft, setSiteDraft] = useState<SiteSettings>(() => settings);
  const [phonesText, setPhonesText] = useState(() => settings.phones.join('\n'));
  const [addressText, setAddressText] = useState(() => settings.footerAddressLines.join('\n'));
  const [savingSettings, setSavingSettings] = useState(false);

  const [importingSeed, setImportingSeed] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const [backupPreview, setBackupPreview] = useState<BackupPreviewSummary | null>(null);
  const [backupFileName, setBackupFileName] = useState('');
  const [restoringBackup, setRestoringBackup] = useState(false);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const isOwner = currentAdmin.role === 'owner';

  useEffect(() => {
    setSiteDraft(settings);
    setPhonesText(settings.phones.join('\n'));
    setAddressText(settings.footerAddressLines.join('\n'));
  }, [settings]);

  const loadAdmins = async () => {
    setLoadingAdmins(true);
    setAdminsError('');
    try {
      const list = await fetchAdmins();
      setAdmins(Array.isArray(list) ? list : []);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Could not load admins.';
      let msg = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed?.error) msg = parsed.error;
      } catch {
        // plain string
      }
      setAdminsError(msg);
      onToast(msg, 'error');
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const phones = phonesText
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
      const footerAddressLines = addressText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const clean = normalizeSiteSettings({
        ...siteDraft,
        phones,
        footerAddressLines,
      });

      await saveSiteSettingsDoc(clean);
      await saveSiteContentDoc(
        'contact',
        normalizeContactContent({
          ...contactContent,
          phones: clean.phones,
          email: clean.email,
        })
      );

      await onRefreshAll();
      onToast('Saved store settings and SEO metadata.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save site settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const runSeedImport = async (overwrite: boolean) => {
    setImportingSeed(true);
    try {
      const res = await importSeedDataToFirestore(overwrite);
      await onRefreshAll();
      onToast(
        `Imported ${res.productsWritten} products, ${res.partsWritten} builder parts, ${res.categoriesWritten} categories, ${res.offersWritten} offers, ${res.bannersWritten} banners, ${res.contentDocsWritten} content pages, and site settings.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Seed import failed.', 'error');
    } finally {
      setImportingSeed(false);
    }
  };

  const handleSeedClick = () => {
    const hasExisting =
      existingProductCount > 0 || existingPartCount > 0 || existingOfferCount > 0;
    if (hasExisting) {
      onAskConfirm({
        title: 'Overwrite existing bundled items by ID?',
        message: `Firestore currently has ${existingProductCount} products, ${existingPartCount} builder parts, and ${existingOfferCount} offers. Continuing will reset matching starter IDs, default categories, site content pages, and default site settings while keeping custom IDs intact.`,
        confirmLabel: 'Overwrite matching starter data',
        danger: true,
        onConfirm: () => runSeedImport(true),
      });
    } else {
      onAskConfirm({
        title: 'Import current website data?',
        message:
          'This copies all 41 products, 52 builder parts, starter categories, 7 offers, editable page texts (Home, About, Contact, Offers), and store settings into Firestore.',
        confirmLabel: 'Import current data',
        onConfirm: () => runSeedImport(true),
      });
    }
  };

  const handleExportBackup = async () => {
    setExportingJson(true);
    try {
      const data = await exportFullBackupJson(true);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `computer-galaxy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('Downloaded full JSON backup.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExportingJson(false);
    }
  };

  const handleSelectBackupFile = async (file: File | undefined) => {
    if (!file) return;
    setBackupFileName(file.name);
    try {
      const text = await file.text();
      const summary = parseAndValidateBackupJson(text);
      setBackupPreview(summary);
      if (!summary.valid) {
        onToast(summary.error || 'Invalid backup JSON file.', 'error');
      }
    } catch (err) {
      setBackupPreview(null);
      onToast(err instanceof Error ? err.message : 'Could not read backup file.', 'error');
    }
  };

  const handleConfirmRestore = () => {
    if (!backupPreview || !backupPreview.valid) return;
    onAskConfirm({
      title: 'Restore selected backup to Firestore?',
      message: `This will write ${backupPreview.products.length} products, ${backupPreview.builderParts.length} builder parts, ${backupPreview.categories.length} categories, ${backupPreview.offers.length} offers, ${backupPreview.banners.length} banners, ${Object.keys(backupPreview.content).length} content pages, and ${backupPreview.settings ? 1 : 0} site settings document from "${backupFileName}".`,
      confirmLabel: 'Confirm restore',
      danger: true,
      onConfirm: async () => {
        setRestoringBackup(true);
        try {
          const res = await restoreBackupToFirestore(backupPreview);
          setBackupPreview(null);
          setBackupFileName('');
          await onRefreshAll();
          onToast(
            `Restored ${res.productsWritten} products, ${res.partsWritten} parts, ${res.categoriesWritten} categories, ${res.offersWritten} offers, ${res.bannersWritten} banners, ${res.contentWritten} content docs, and ${res.settingsWritten} settings.`
          );
        } finally {
          setRestoringBackup(false);
        }
      },
    });
  };

  const handleAddEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingAdmin(true);
    try {
      await addAdminEditor(newEmail, newName, currentAdmin.email);
      setNewEmail('');
      setNewName('');
      await loadAdmins();
      onToast('Added editor account.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add editor.', 'error');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = (record: AdminUserRecord) => {
    onAskConfirm({
      title: `Remove admin access for ${record.email}?`,
      message:
        'This Google account will immediately lose permission to open or edit the admin panel.',
      confirmLabel: 'Remove access',
      danger: true,
      onConfirm: async () => {
        await removeAdminEditor(record.email);
        await loadAdmins();
        onToast(`Removed ${record.email}.`);
      },
    });
  };

  const updateSeoField = (page: SeoPageKey, field: 'title' | 'description', value: string) => {
    setSiteDraft((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [page]: {
          ...prev.seo[page],
          [field]: value,
        },
      },
    }));
  };

  return (
    <div className="cg-settings-grid">
      <form className="cg-panel" style={{ display: 'grid', gap: '1.25rem' }} onSubmit={(e) => void handleSaveSiteSettings(e)}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem' }}>Store Settings, Media &amp; SEO</h2>
            <p className="cg-field-hint">
              Controls contact numbers, WhatsApp, email, map location, intro YouTube video, Cloudinary uploads, and page SEO tags across the public website.
            </p>
          </div>
          <button type="submit" className="cg-btn cg-btn--primary" disabled={savingSettings}>
            {savingSettings ? 'Saving settings...' : 'Save site settings'}
          </button>
        </div>

        <div className="cg-form-grid">
          <div className="cg-field">
            <label htmlFor="cg-s-brand">Brand Name</label>
            <input
              id="cg-s-brand"
              type="text"
              className="cg-input"
              value={siteDraft.brandName}
              onChange={(e) => setSiteDraft((p) => ({ ...p, brandName: e.target.value }))}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-wa">WhatsApp Number (digits with country code)</label>
            <input
              id="cg-s-wa"
              type="text"
              className="cg-input tabular"
              placeholder="917014443922"
              value={siteDraft.whatsappNumber}
              onChange={(e) => setSiteDraft((p) => ({ ...p, whatsappNumber: e.target.value }))}
            />
          </div>

          <div className="cg-field cg-field--full">
            <label htmlFor="cg-s-tagline">Store Footer Tagline</label>
            <input
              id="cg-s-tagline"
              type="text"
              className="cg-input"
              value={siteDraft.tagline}
              onChange={(e) => setSiteDraft((p) => ({ ...p, tagline: e.target.value }))}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-email">Store Email</label>
            <input
              id="cg-s-email"
              type="email"
              className="cg-input"
              value={siteDraft.email}
              onChange={(e) => setSiteDraft((p) => ({ ...p, email: e.target.value }))}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-hours">Opening Hours</label>
            <input
              id="cg-s-hours"
              type="text"
              className="cg-input"
              value={siteDraft.hours}
              onChange={(e) => setSiteDraft((p) => ({ ...p, hours: e.target.value }))}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-phones">Phone Numbers (one per line; first is primary footer phone)</label>
            <textarea
              id="cg-s-phones"
              className="cg-textarea"
              style={{ minHeight: '4.5rem' }}
              value={phonesText}
              onChange={(e) => setPhonesText(e.target.value)}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-addr">Footer Address Lines (one per line)</label>
            <textarea
              id="cg-s-addr"
              className="cg-textarea"
              style={{ minHeight: '4.5rem' }}
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-mapq">Google Maps Search Text</label>
            <input
              id="cg-s-mapq"
              type="text"
              className="cg-input"
              value={siteDraft.mapsQuery}
              onChange={(e) => setSiteDraft((p) => ({ ...p, mapsQuery: e.target.value }))}
            />
          </div>

          <div className="cg-field">
            <label htmlFor="cg-s-mape">Optional Google Maps Embed URL</label>
            <input
              id="cg-s-mape"
              type="text"
              className="cg-input"
              placeholder="Leave blank to auto-embed from search text"
              value={siteDraft.mapsEmbedUrl}
              onChange={(e) => setSiteDraft((p) => ({ ...p, mapsEmbedUrl: e.target.value }))}
            />
          </div>
        </div>

        <div className="cg-form-grid" style={{ paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <h3 className="cg-field--full" style={{ fontSize: '1.02rem' }}>Welcome Video Popup &amp; YouTube Settings</h3>
          <div className="cg-field cg-field--full">
            <label htmlFor="cg-s-yt">YouTube URL</label>
            <input
              id="cg-s-yt"
              type="text"
              className="cg-input"
              value={siteDraft.youtubeUrl}
              onChange={(e) => setSiteDraft((p) => ({ ...p, youtubeUrl: e.target.value }))}
            />
            <span className="cg-field-hint">
              Detected Video ID: <strong>{extractYoutubeIdFromUrl(siteDraft.youtubeUrl)}</strong> (You can also manage thumbnail preview, start second, and Enable toggle in <strong>Intro Video</strong>)
            </span>
          </div>
          <div className="cg-field">
            <label htmlFor="cg-s-psec">Preview Length (5 to 60 seconds)</label>
            <input
              id="cg-s-psec"
              type="number"
              min={5}
              max={60}
              className="cg-input tabular"
              value={siteDraft.previewSeconds}
              onChange={(e) =>
                setSiteDraft((p) => ({ ...p, previewSeconds: Number(e.target.value) || 25 }))
              }
            />
          </div>
          <div className="cg-field" style={{ alignContent: 'center' }}>
            <label className="cg-check">
              <input
                type="checkbox"
                checked={siteDraft.showOncePerSession}
                onChange={(e) =>
                  setSiteDraft((p) => ({ ...p, showOncePerSession: e.target.checked }))
                }
              />
              <span>Show intro popup once per browser session</span>
            </label>
          </div>
        </div>

        <div className="cg-form-grid" style={{ paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <div className="cg-field cg-field--full">
            <h3 style={{ fontSize: '1.02rem' }}>Cloudinary Image Uploads</h3>
            <p className="cg-field-hint">
              Unsigned upload presets are public by design and do not contain secrets. Configure both values below to enable browser WebP uploads in Products and Offers.
            </p>
          </div>
          <div className="cg-field">
            <label htmlFor="cg-s-cloud">Cloudinary Cloud Name</label>
            <input
              id="cg-s-cloud"
              type="text"
              className="cg-input"
              placeholder="e.g. dfabc1234"
              value={siteDraft.cloudinaryCloudName}
              onChange={(e) =>
                setSiteDraft((p) => ({ ...p, cloudinaryCloudName: e.target.value }))
              }
            />
          </div>
          <div className="cg-field">
            <label htmlFor="cg-s-preset">Cloudinary Unsigned Upload Preset</label>
            <input
              id="cg-s-preset"
              type="text"
              className="cg-input"
              placeholder="e.g. cg_unsigned_webp"
              value={siteDraft.cloudinaryUploadPreset}
              onChange={(e) =>
                setSiteDraft((p) => ({ ...p, cloudinaryUploadPreset: e.target.value }))
              }
            />
          </div>
        </div>

        <div style={{ display: 'grid', gap: '0.85rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <div>
            <h3 style={{ fontSize: '1.02rem' }}>Page Titles &amp; Meta Descriptions (All Public Pages)</h3>
            <p className="cg-field-hint">
              Updated dynamically in document.title and meta description tags on each page.
            </p>
          </div>
          <div className="cg-seo-grid">
            {SEO_PAGE_META.map((meta) => {
              const entry = siteDraft.seo[meta.key];
              return (
                <div key={meta.key} className="cg-seo-card">
                  <strong>{meta.label} ({meta.path})</strong>
                  <div className="cg-field">
                    <div className="cg-label-row">
                      <label htmlFor={`cg-seo-t-${meta.key}`}>Title</label>
                      <span className={`cg-char-count${entry.title.length > 65 ? ' is-warn' : ''}`}>
                        {entry.title.length} chars
                      </span>
                    </div>
                    <input
                      id={`cg-seo-t-${meta.key}`}
                      type="text"
                      className="cg-input"
                      value={entry.title}
                      onChange={(e) => updateSeoField(meta.key, 'title', e.target.value)}
                    />
                  </div>
                  <div className="cg-field">
                    <div className="cg-label-row">
                      <label htmlFor={`cg-seo-d-${meta.key}`}>Meta Description</label>
                      <span className={`cg-char-count${entry.description.length > 160 ? ' is-warn' : ''}`}>
                        {entry.description.length} chars
                      </span>
                    </div>
                    <textarea
                      id={`cg-seo-d-${meta.key}`}
                      className="cg-textarea"
                      style={{ minHeight: '3.75rem' }}
                      value={entry.description}
                      onChange={(e) => updateSeoField(meta.key, 'description', e.target.value)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="cg-btn cg-btn--primary" disabled={savingSettings}>
            {savingSettings ? 'Saving settings...' : 'Save site settings'}
          </button>
        </div>
      </form>

      <section className="cg-panel" style={{ display: 'grid', gap: '0.85rem' }}>
        <h2 style={{ fontSize: '1.15rem' }}>Import, Export &amp; Restore Backup</h2>
        <p className="cg-field-hint">
          Copy all starter products, builder parts, offers, site content, and settings into Firestore, download a full JSON backup, or restore from a saved JSON backup.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {isOwner && (
            <button
              type="button"
              className="cg-btn cg-btn--primary"
              disabled={importingSeed}
              onClick={handleSeedClick}
            >
              {importingSeed ? 'Importing...' : 'Import current data'}
            </button>
          )}
          <button
            type="button"
            className="cg-btn"
            disabled={exportingJson}
            onClick={() => void handleExportBackup()}
          >
            {exportingJson ? 'Preparing backup...' : 'Export backup'}
          </button>
          {isOwner && (
            <>
              <input
                ref={backupFileRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  void handleSelectBackupFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="cg-btn"
                disabled={restoringBackup}
                onClick={() => backupFileRef.current?.click()}
              >
                Restore backup (JSON)
              </button>
            </>
          )}
        </div>

        {!isOwner && (
          <span className="cg-field-hint">
            Only the store owner ({OWNER_EMAILS.join(', ')}) can run initial imports or restore backups.
          </span>
        )}

        {isOwner && backupPreview && (
          <div className="cg-restore-preview">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong>Backup file: {backupFileName}</strong>
              <button
                type="button"
                className="cg-btn cg-btn--sm"
                onClick={() => {
                  setBackupPreview(null);
                  setBackupFileName('');
                }}
              >
                Clear selection
              </button>
            </div>
            {!backupPreview.valid ? (
              <div className="cg-alert-error cg-alert-error--light">{backupPreview.error}</div>
            ) : (
              <>
                <p className="cg-field-hint">
                  Exported: {backupPreview.exportedAt || 'Unknown date'} · Store: {backupPreview.store || 'Computer Galaxy'}
                </p>
                <div className="cg-restore-counts">
                  <span>Products: <strong>{backupPreview.products.length}</strong></span>
                  <span>Builder parts: <strong>{backupPreview.builderParts.length}</strong></span>
                  <span>Categories: <strong>{backupPreview.categories.length}</strong></span>
                  <span>Offers: <strong>{backupPreview.offers.length}</strong></span>
                  <span>Banners: <strong>{backupPreview.banners.length}</strong></span>
                  <span>Content docs: <strong>{Object.keys(backupPreview.content).length}</strong></span>
                  <span>Settings doc: <strong>{backupPreview.settings ? 'Yes' : 'No'}</strong></span>
                </div>
                <div>
                  <button
                    type="button"
                    className="cg-btn cg-btn--primary"
                    disabled={restoringBackup}
                    onClick={handleConfirmRestore}
                  >
                    {restoringBackup ? 'Restoring...' : 'Confirm & Restore backup'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="cg-panel" style={{ display: 'grid', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem' }}>Admins</h2>
          <p className="cg-field-hint">
            Google accounts permitted to sign in to the Computer Galaxy admin panel.
          </p>
        </div>

        {loadingAdmins ? (
          <p className="cg-field-hint">Loading admins...</p>
        ) : adminsError ? (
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
            <span>Could not load admin accounts: {adminsError}</span>
            <button type="button" className="cg-btn cg-btn--sm" onClick={() => void loadAdmins()}>
              Retry
            </button>
          </div>
        ) : admins.length === 0 ? (
          <p className="cg-field-hint">No admin records found yet.</p>
        ) : (
          <div>
            {admins.map((a) => (
              <div key={a.email} className="cg-admin-row">
                <div>
                  <strong>{a.email}</strong>
                  <div className="cg-item-sub">
                    <span className={`cg-badge ${a.role === 'owner' ? 'cg-badge--gold' : 'cg-badge--muted'}`}>
                      {a.role}
                    </span>
                    {a.displayName && <span>{a.displayName}</span>}
                  </div>
                </div>
                {isOwner && !OWNER_EMAILS.includes(a.email) && (
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm cg-btn--danger"
                    onClick={() => handleRemoveAdmin(a)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {isOwner && (
          <form
            onSubmit={(e) => void handleAddEditor(e)}
            className="cg-form-grid"
            style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}
          >
            <div className="cg-field">
              <label htmlFor="cg-add-email">Add editor Google email</label>
              <input
                id="cg-add-email"
                type="email"
                required
                className="cg-input"
                placeholder="staff@gmail.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="cg-field">
              <label htmlFor="cg-add-name">Name (optional)</label>
              <input
                id="cg-add-name"
                type="text"
                className="cg-input"
                placeholder="Store staff name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="cg-field cg-field--full">
              <div>
                <button type="submit" className="cg-btn cg-btn--primary" disabled={addingAdmin}>
                  {addingAdmin ? 'Adding...' : 'Add editor'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
