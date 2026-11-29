/* ==========================================================================
   Client intro video popup settings
   Reads cached Firestore settings synchronously if present within 2 minutes,
   otherwise falls back to bundled defaults.
   ========================================================================== */
const ENABLED = true;
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=FoTHBvSVRA4';
const YOUTUBE_ID = 'FoTHBvSVRA4';
const PREVIEW_START_SECONDS = 0;
const PREVIEW_SECONDS = 25;
const PLAYER_MAX_WIDTH = 800;
const SHOW_ONCE_PER_SESSION = true;

function extractVideoId(url) {
  const input = String(url || '').trim();
  if (!input) return YOUTUBE_ID;
  try {
    const parsed = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com' ||
      host === 'www.youtube-nocookie.com'
    ) {
      const segs = parsed.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
      let candidate = '';
      if (segs[0] === 'shorts' || segs[0] === 'embed' || segs[0] === 'live') {
        candidate = segs[1] || '';
      } else {
        candidate = parsed.searchParams.get('v') || '';
      }
      if (/^[A-Za-z0-9_-]{11}$/.test(candidate)) return candidate;
    }
  } catch (_e) {
    // Fallback regex below
  }
  const m = input.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,20})/);
  return m ? m[1] : YOUTUBE_ID;
}

window.PCS = window.PCS || {};
PCS.videoConfig = {
  ENABLED: ENABLED,
  YOUTUBE_URL: YOUTUBE_URL,
  YOUTUBE_ID: YOUTUBE_ID,
  PREVIEW_START_SECONDS: PREVIEW_START_SECONDS,
  PREVIEW_SECONDS: PREVIEW_SECONDS,
  PLAYER_MAX_WIDTH: PLAYER_MAX_WIDTH,
  SHOW_ONCE_PER_SESSION: SHOW_ONCE_PER_SESSION
};

try {
  const raw = typeof localStorage !== 'undefined' && localStorage.getItem('cg.site.cache.v1');
  if (raw) {
    const parsed = JSON.parse(raw);
    const ts = Number(parsed && (parsed.fetchedAt ?? parsed.ts));
    const age = Date.now() - ts;
    const s = (parsed && parsed.settings) || (parsed && parsed.data && parsed.data.settings);
    if (age >= 0 && age <= 2 * 60 * 1000 && s) {
      if (typeof s.introVideoEnabled === 'boolean') {
        PCS.videoConfig.ENABLED = s.introVideoEnabled;
      }
      if (typeof s.youtubeUrl === 'string' && s.youtubeUrl.trim()) {
        PCS.videoConfig.YOUTUBE_URL = s.youtubeUrl.trim();
        PCS.videoConfig.YOUTUBE_ID = extractVideoId(s.youtubeUrl.trim());
      }
      if (typeof s.previewStartSeconds === 'number' && s.previewStartSeconds >= 0) {
        PCS.videoConfig.PREVIEW_START_SECONDS = Math.round(s.previewStartSeconds);
      }
      if (typeof s.previewSeconds === 'number' && s.previewSeconds >= 5 && s.previewSeconds <= 60) {
        PCS.videoConfig.PREVIEW_SECONDS = Math.round(s.previewSeconds);
      }
      if (typeof s.showOncePerSession === 'boolean') {
        PCS.videoConfig.SHOW_ONCE_PER_SESSION = s.showOncePerSession;
      }
    }
  }
} catch (_e) {
  // Ignore cache read errors in restricted environments
}
