'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const vm = require('node:vm');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');

function loadTsModule(relPath) {
  const res = esbuild.buildSync({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    target: 'node20',
  });
  const code = res.outputFiles[0].text;
  const mod = new Module(relPath);
  mod.paths = Module._nodeModulePaths(ROOT);
  mod._compile(code, path.join(ROOT, relPath));
  return mod.exports;
}

const siteDefaults = loadTsModule('src/data/siteDefaults.ts');
const siteHelpers = loadTsModule('src/data/siteHelpers.ts');

test('Part 2 defaults include all 7 offers, 4 content pages, and complete SEO/settings fields', () => {
  assert.equal(siteDefaults.DEFAULT_OFFERS.length, 7);
  assert.deepEqual(
    Object.keys(siteDefaults.DEFAULT_SITE_CONTENT).sort(),
    ['about', 'contact', 'home', 'offers']
  );
  assert.equal(siteDefaults.SEO_PAGE_META.length, 11);
  assert.equal(siteDefaults.DEFAULT_SITE_SETTINGS.whatsappNumber, '917014443922');
  assert.equal(siteDefaults.DEFAULT_SITE_SETTINGS.previewSeconds, 25);
  assert.equal(siteDefaults.DEFAULT_SITE_SETTINGS.showOncePerSession, true);
});

test('preparePublicEnquiryPayload enforces mobile pattern, required name, max lengths, status new, and source', () => {
  const badPhone = siteHelpers.preparePublicEnquiryPayload({
    name: 'Ravi Kumar',
    mobile: '1234567890',
  });
  assert.equal(badPhone.ok, false);

  const badName = siteHelpers.preparePublicEnquiryPayload({
    name: '   ',
    mobile: '9876543210',
  });
  assert.equal(badName.ok, false);

  const valid = siteHelpers.preparePublicEnquiryPayload({
    name: '  Asha Sharma  ',
    mobile: '+91 98765 43210',
    email: 'asha@example.com',
    cityState: 'Sirohi, Rajasthan',
    pinCode: '307001',
    pcConfig: 'Ryzen 5 + RTX 4060',
    budget: '75000',
    message: 'a'.repeat(2500),
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.payload.name, 'Asha Sharma');
  assert.equal(valid.payload.mobile, '9876543210');
  assert.equal(valid.payload.status, 'new');
  assert.equal(valid.payload.source, 'contact form');
  assert.equal(valid.payload.message.length, 1999);
});

test('isEnquiryCooldownActive enforces 30-second per-browser submit cooldown', () => {
  const t0 = 1_700_000_000_000;
  assert.equal(siteHelpers.isEnquiryCooldownActive(null, t0).blocked, false);
  const within = siteHelpers.isEnquiryCooldownActive(t0, t0 + 12_400);
  assert.equal(within.blocked, true);
  assert.equal(within.remainingSeconds, 18);
  assert.equal(siteHelpers.isEnquiryCooldownActive(t0, t0 + 30_000).blocked, false);
});

test('computeEnquiryMetrics calculates today, week, new count, needs follow-up (>2 days), and latest 5', () => {
  const now = new Date('2026-11-29T12:00:00.000Z').getTime();
  const sample = [
    { id: 'e1', name: 'Today', mobile: '9876543210', source: 'contact form', status: 'new', createdAt: now - 3600_000 },
    { id: 'e2', name: 'TwoDaysAgoNew', mobile: '9876543211', source: 'contact form', status: 'new', createdAt: now - 3 * 86400_000 },
    { id: 'e3', name: 'ThreeDaysAgoQuoted', mobile: '9876543212', source: 'contact form', status: 'quoted', createdAt: now - 3 * 86400_000 },
    { id: 'e4', name: 'FourDaysAgoNew', mobile: '9876543213', source: 'contact form', status: 'new', createdAt: now - 4 * 86400_000 },
    { id: 'e5', name: 'OlderNew', mobile: '9876543214', source: 'contact form', status: 'new', createdAt: now - 10 * 86400_000 },
    { id: 'e6', name: 'ClosedOld', mobile: '9876543215', source: 'contact form', status: 'closed', createdAt: now - 12 * 86400_000 },
  ];
  const m = siteHelpers.computeEnquiryMetrics(sample, now);
  assert.equal(m.todayCount, 1);
  assert.equal(m.weekCount, 3);
  assert.equal(m.newCount, 4);
  assert.equal(m.needsFollowUpCount, 3);
  assert.equal(m.latest.length, 5);
  assert.equal(m.latest[0].id, 'e1');
});

test('buildWhatsAppReplyUrl and exportEnquiriesCsv format enquiry outreach accurately', () => {
  const waUrl = siteHelpers.buildWhatsAppReplyUrl('+91 7014443922', 'Ravi');
  assert.equal(
    waUrl,
    'https://wa.me/917014443922?text=Hello%20Ravi%2C%20this%20is%20Computer%20Galaxy%20about%20your%20enquiry.'
  );

  const csv = siteHelpers.exportEnquiriesCsv([
    {
      id: 'enq-1',
      name: 'Ravi, Jr.',
      mobile: '9876543210',
      email: 'ravi@example.com',
      cityState: 'Sirohi',
      pinCode: '307001',
      pcConfig: 'Ryzen 5',
      budget: '50000',
      message: 'Need "gaming" PC',
      source: 'contact form',
      status: 'new',
      note: 'Call at 5 PM',
      createdAt: '2026-11-29T10:00:00.000Z',
    },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[1], /"Ravi, Jr\."/);
  assert.match(lines[1], /"Need ""gaming"" PC"/);
});

test('mergeOffersForStorefront filters hidden offers, sorts by order, and falls back when remote is empty', () => {
  const fallback = siteHelpers.mergeOffersForStorefront([], siteDefaults.DEFAULT_OFFERS);
  assert.equal(fallback.usedFallback, true);
  assert.equal(fallback.offers.length, 7);

  const custom = siteHelpers.mergeOffersForStorefront(
    [
      { id: 'b', title: 'Second', href: '/shop?sort=discount', img: '', objectPosition: '50% 50%', alt: '', icon: 'tag', visible: true, order: 2 },
      { id: 'h', title: 'Hidden', href: '/shop', img: '', objectPosition: '50% 50%', alt: '', icon: 'tag', visible: false, order: 0 },
      { id: 'a', title: 'First', href: '/shop?cat=prebuilt', img: '', objectPosition: '50% 50%', alt: '', icon: 'tag', visible: true, order: 1 },
    ],
    siteDefaults.DEFAULT_OFFERS
  );
  assert.equal(custom.usedFallback, false);
  assert.deepEqual(custom.offers.map((o) => o.id), ['a', 'b']);
});

test('normalizeContentBundle and normalizeSiteSettings fill missing fields from bundled defaults', () => {
  const partialContent = siteHelpers.normalizeContentBundle({
    about: { intro: 'Custom Sirohi intro.' },
    home: { announcementBar: 'Diwali Sale Live Now' },
  });
  assert.equal(partialContent.about.intro, 'Custom Sirohi intro.');
  assert.equal(partialContent.about.visionText, siteDefaults.DEFAULT_ABOUT_CONTENT.visionText);
  assert.equal(partialContent.home.announcementBar, 'Diwali Sale Live Now');
  assert.equal(partialContent.home.heroTitle, siteDefaults.DEFAULT_HOME_CONTENT.heroTitle);

  const partialSettings = siteHelpers.normalizeSiteSettings({
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
    previewSeconds: 15,
    showOncePerSession: false,
  });
  assert.equal(siteHelpers.extractYoutubeIdFromUrl(partialSettings.youtubeUrl), 'dQw4w9WgXcQ');
  assert.equal(partialSettings.previewSeconds, 15);
  assert.equal(partialSettings.showOncePerSession, false);
  assert.equal(partialSettings.brandName, 'Computer Galaxy');
});

test('parseAndValidateBackupJson rejects malformed files and accepts exported backups', () => {
  const badJson = siteHelpers.parseAndValidateBackupJson('{not json');
  assert.equal(badJson.valid, false);

  const emptyObj = siteHelpers.parseAndValidateBackupJson('{}');
  assert.equal(emptyObj.valid, false);

  const ok = siteHelpers.parseAndValidateBackupJson(
    JSON.stringify({
      exportedAt: '2026-11-29T10:00:00.000Z',
      store: 'Computer Galaxy',
      offers: siteDefaults.DEFAULT_OFFERS,
      content: { home: { announcementBar: 'Updated banner' } },
      settings: { brandName: 'Computer Galaxy' },
    })
  );
  assert.equal(ok.valid, true);
  assert.equal(ok.offers.length, 7);
  assert.equal(ok.content.home.announcementBar, 'Updated banner');
  assert.equal(ok.settings.brandName, 'Computer Galaxy');
});

test('video-config reads fresh cached settings/site overrides synchronously from localStorage', () => {
  const cachedPayload = JSON.stringify({
    fetchedAt: Date.now(),
    settings: {
      youtubeUrl: 'https://www.youtube.com/watch?v=abc123XYZ99',
      previewSeconds: 40,
      showOncePerSession: false,
    },
  });
  const ctx = {
    localStorage: {
      getItem(k) {
        return k === 'cg.site.cache.v1' ? cachedPayload : null;
      },
    },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'video-config.js'), 'utf8'), ctx);
  assert.equal(ctx.PCS.videoConfig.YOUTUBE_ID, 'abc123XYZ99');
  assert.equal(ctx.PCS.videoConfig.PREVIEW_SECONDS, 40);
  assert.equal(ctx.PCS.videoConfig.SHOW_ONCE_PER_SESSION, false);
});
