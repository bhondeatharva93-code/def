import React, { useEffect, useState } from 'react';
import { saveSiteSettingsDoc } from '../../data/adminApi';
import { DEFAULT_SITE_SETTINGS, SiteSettings } from '../../data/siteDefaults';
import { normalizeSiteSettings, parseYoutubeVideoId } from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';

interface IntroVideoViewProps {
  settings: SiteSettings;
  loading: boolean;
  error?: string;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

export function IntroVideoView({
  settings,
  loading,
  error,
  onRefresh,
  onAskConfirm,
  onToast,
}: IntroVideoViewProps) {
  const [enabled, setEnabled] = useState<boolean>(settings.introVideoEnabled !== false);
  const [youtubeUrl, setYoutubeUrl] = useState<string>(settings.youtubeUrl);
  const [startSeconds, setStartSeconds] = useState<string>(String(settings.previewStartSeconds ?? 0));
  const [lengthSeconds, setLengthSeconds] = useState<string>(String(settings.previewSeconds ?? 25));
  const [showOncePerSession, setShowOncePerSession] = useState<boolean>(settings.showOncePerSession);
  const [thumbQuality, setThumbQuality] = useState<'maxresdefault' | 'hqdefault'>('maxresdefault');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(settings.introVideoEnabled !== false);
    setYoutubeUrl(settings.youtubeUrl);
    setStartSeconds(String(settings.previewStartSeconds ?? 0));
    setLengthSeconds(String(settings.previewSeconds ?? 25));
    setShowOncePerSession(settings.showOncePerSession);
    setErrors({});
  }, [settings]);

  const parsedId = parseYoutubeVideoId(youtubeUrl);

  useEffect(() => {
    setThumbQuality('maxresdefault');
  }, [parsedId]);

  const validate = (): {
    ok: boolean;
    videoId: string | null;
    start: number;
    length: number;
  } => {
    const nextErr: Record<string, string> = {};
    const vid = parseYoutubeVideoId(youtubeUrl);
    if (!youtubeUrl.trim()) {
      nextErr.youtubeUrl = 'Please enter a YouTube video link.';
    } else if (!vid) {
      nextErr.youtubeUrl =
        'Enter a valid YouTube link (watch?v=..., youtu.be/..., /shorts/..., or /embed/...).';
    }

    const startNum = Number(startSeconds);
    if (!Number.isFinite(startNum) || startNum < 0 || startNum > 36000) {
      nextErr.previewStartSeconds = 'Preview start second must be 0 or greater.';
    }

    const lenNum = Number(lengthSeconds);
    if (!Number.isFinite(lenNum) || lenNum < 5 || lenNum > 60) {
      nextErr.previewSeconds = 'Preview length must be between 5 and 60 seconds.';
    }

    setErrors(nextErr);
    return {
      ok: Object.keys(nextErr).length === 0,
      videoId: vid,
      start: Math.max(0, Math.round(startNum || 0)),
      length: Math.min(60, Math.max(5, Math.round(lenNum || 25))),
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validate();
    if (!check.ok || !check.videoId) return;

    setSaving(true);
    try {
      const updated = normalizeSiteSettings({
        ...settings,
        introVideoEnabled: enabled,
        youtubeUrl: youtubeUrl.trim(),
        previewStartSeconds: check.start,
        previewSeconds: check.length,
        showOncePerSession,
      });
      await saveSiteSettingsDoc(updated);
      await onRefresh();
      onToast('Saved Intro Video settings.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save Intro Video settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    onAskConfirm({
      title: 'Reset Intro Video settings to default?',
      message:
        'This restores the default YouTube link, start second (0s), preview length (25s), once-per-session setting, and enables the intro popup.',
      confirmLabel: 'Reset to default',
      danger: true,
      onConfirm: async () => {
        const updated = normalizeSiteSettings({
          ...settings,
          introVideoEnabled: DEFAULT_SITE_SETTINGS.introVideoEnabled,
          youtubeUrl: DEFAULT_SITE_SETTINGS.youtubeUrl,
          previewStartSeconds: DEFAULT_SITE_SETTINGS.previewStartSeconds,
          previewSeconds: DEFAULT_SITE_SETTINGS.previewSeconds,
          showOncePerSession: DEFAULT_SITE_SETTINGS.showOncePerSession,
        });
        await saveSiteSettingsDoc(updated);
        await onRefresh();
        onToast('Reset Intro Video settings to default.');
      },
    });
  };

  const youtubeWatchHref = parsedId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(parsedId)}`
    : DEFAULT_SITE_SETTINGS.youtubeUrl;

  const thumbnailSrc = parsedId
    ? `https://i.ytimg.com/vi/${encodeURIComponent(parsedId)}/${thumbQuality}.jpg`
    : '';

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="cg-alert-error cg-alert-error--light" role="alert">
          {error}
        </div>
      )}

      <div className="cg-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem' }}>Intro Video Popup</h2>
          <p className="cg-field-hint">
            Controls the welcome YouTube popup shown when visitors first arrive on the site.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a
            className="cg-btn cg-btn--sm"
            href="/?intro=1"
            target="_blank"
            rel="noopener noreferrer"
          >
            Preview on storefront
          </a>
          <button
            type="button"
            className="cg-btn cg-btn--sm cg-btn--danger"
            disabled={saving || loading}
            onClick={handleReset}
          >
            Reset to default
          </button>
        </div>
      </div>

      <form
        className="cg-intro-layout"
        onSubmit={(e) => void handleSave(e)}
        noValidate
      >
        <section className="cg-panel" style={{ display: 'grid', gap: '1rem' }}>
          <div className="cg-field cg-field--full">
            <label className="cg-check">
              <input
                id="cg-iv-enabled"
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              <span>Enabled (show intro video popup on storefront)</span>
            </label>
            <span className="cg-field-hint">
              When turned off, the video popup does not appear anywhere on the public website.
            </span>
          </div>

          <div className="cg-field cg-field--full">
            <label htmlFor="cg-iv-url">YouTube URL *</label>
            <input
              id="cg-iv-url"
              type="url"
              className="cg-input"
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or /shorts/..."
              value={youtubeUrl}
              onChange={(e) => {
                setYoutubeUrl(e.target.value);
                if (errors.youtubeUrl) {
                  setErrors((prev) => ({ ...prev, youtubeUrl: '' }));
                }
              }}
            />
            {errors.youtubeUrl ? (
              <span className="cg-field-err" role="alert">{errors.youtubeUrl}</span>
            ) : (
              <span className="cg-field-hint">
                Extracted Video ID: <strong>{parsedId || 'None'}</strong> (supports watch, youtu.be, shorts, and embed links)
              </span>
            )}
          </div>

          <div className="cg-form-grid">
            <div className="cg-field">
              <label htmlFor="cg-iv-start">Preview start second</label>
              <input
                id="cg-iv-start"
                type="number"
                min={0}
                max={36000}
                step={1}
                className="cg-input tabular"
                value={startSeconds}
                onChange={(e) => setStartSeconds(e.target.value)}
              />
              {errors.previewStartSeconds ? (
                <span className="cg-field-err">{errors.previewStartSeconds}</span>
              ) : (
                <span className="cg-field-hint">Seconds into the video to start playback (0 for start).</span>
              )}
            </div>

            <div className="cg-field">
              <label htmlFor="cg-iv-length">Preview length in seconds (5 to 60)</label>
              <input
                id="cg-iv-length"
                type="number"
                min={5}
                max={60}
                step={1}
                className="cg-input tabular"
                value={lengthSeconds}
                onChange={(e) => setLengthSeconds(e.target.value)}
              />
              {errors.previewSeconds ? (
                <span className="cg-field-err">{errors.previewSeconds}</span>
              ) : (
                <span className="cg-field-hint">Allowed range: 5 to 60 seconds.</span>
              )}
            </div>
          </div>

          <div className="cg-field cg-field--full">
            <label className="cg-check">
              <input
                id="cg-iv-session"
                type="checkbox"
                checked={showOncePerSession}
                onChange={(e) => setShowOncePerSession(e.target.checked)}
              />
              <span>Show once per session</span>
            </label>
            <span className="cg-field-hint">
              If checked, visitors see the popup once per browser tab session instead of every page reload.
            </span>
          </div>

          <div className="cg-alert-warn" role="note">
            If the video does not play here, turn on <strong>Allow embedding</strong> for it in YouTube Studio.
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cg-btn"
              disabled={saving || loading}
              onClick={handleReset}
            >
              Reset to default
            </button>
            <button
              type="submit"
              className="cg-btn cg-btn--primary"
              disabled={saving || loading}
            >
              {saving ? 'Saving...' : 'Save Intro Video'}
            </button>
          </div>
        </section>

        <aside className="cg-panel" style={{ display: 'grid', gap: '0.875rem', alignContent: 'start' }}>
          <div className="cg-label-row">
            <strong>Thumbnail Preview</strong>
            <span className={`cg-badge ${enabled ? 'cg-badge--ok' : 'cg-badge--muted'}`}>
              {enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          <div className="cg-offer-card__media" style={{ borderRadius: '0.625rem' }}>
            {parsedId ? (
              <img
                src={thumbnailSrc}
                alt={`YouTube thumbnail preview for ${parsedId}`}
                onError={() => {
                  if (thumbQuality === 'maxresdefault') {
                    setThumbQuality('hqdefault');
                  }
                }}
              />
            ) : (
              <span className="cg-field-hint" style={{ padding: '1rem', color: '#a1a1aa' }}>
                Enter a valid YouTube URL to preview thumbnail
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gap: '0.35rem' }}>
            <span className="cg-field-hint">
              Video ID: <strong>{parsedId || 'Invalid link'}</strong>
            </span>
            <span className="cg-field-hint">
              Playback window: <strong>{Math.max(0, Number(startSeconds) || 0)}s</strong> for{' '}
              <strong>{Number(lengthSeconds) || 25}s</strong>
            </span>
          </div>

          {parsedId && (
            <a
              className="cg-btn cg-btn--sm"
              href={youtubeWatchHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open on YouTube
            </a>
          )}
        </aside>
      </form>
    </div>
  );
}
