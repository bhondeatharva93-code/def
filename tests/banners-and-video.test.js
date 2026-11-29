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

function loadBannerLogic() {
  const ctx = { console };
  ctx.window = ctx;
  vm.createContext(ctx);
  const code = fs.readFileSync(path.join(ROOT, 'js', 'banners.js'), 'utf8');
  vm.runInContext(code, ctx, { filename: 'banners.js' });
  return ctx.PCS.bannerLogic;
}

const siteDefaults = loadTsModule('src/data/siteDefaults.ts');
const siteHelpers = loadTsModule('src/data/siteHelpers.ts');

test('parseYoutubeVideoId accepts watch, youtu.be, shorts, and embed URLs and rejects invalid URLs', () => {
  assert.equal(
    siteHelpers.parseYoutubeVideoId('https://www.youtube.com/watch?v=FoTHBvSVRA4'),
    'FoTHBvSVRA4'
  );
  assert.equal(
    siteHelpers.parseYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=10'),
    'dQw4w9WgXcQ'
  );
  assert.equal(
    siteHelpers.parseYoutubeVideoId('https://www.youtube.com/shorts/AbCdEf12345'),
    'AbCdEf12345'
  );
  assert.equal(
    siteHelpers.parseYoutubeVideoId('https://www.youtube.com/embed/XyZ98765432'),
    'XyZ98765432'
  );
  assert.equal(siteHelpers.parseYoutubeVideoId('https://vimeo.com/123456'), null);
  assert.equal(siteHelpers.parseYoutubeVideoId('not-a-youtube-link'), null);
  assert.equal(siteHelpers.parseYoutubeVideoId('https://www.youtube.com/watch?v=short'), null);
});

test('normalizeSiteSettings enforces introVideoEnabled, previewStartSeconds, and clamps previewSeconds 5..60', () => {
  const s = siteHelpers.normalizeSiteSettings({
    introVideoEnabled: false,
    previewStartSeconds: 18,
    previewSeconds: 95,
  });
  assert.equal(s.introVideoEnabled, false);
  assert.equal(s.previewStartSeconds, 18);
  assert.equal(s.previewSeconds, 60);

  const sLow = siteHelpers.normalizeSiteSettings({ previewSeconds: 2 });
  assert.equal(sLow.previewSeconds, 5);
  assert.equal(siteDefaults.DEFAULT_SITE_SETTINGS.introVideoEnabled, true);
  assert.equal(siteDefaults.DEFAULT_SITE_SETTINGS.previewStartSeconds, 0);
});

test('getKolkataDateString converts UTC timestamps accurately to Asia/Kolkata calendar date', () => {
  const utcEvening = Date.parse('2026-11-29T18:31:00.000Z'); // 00:01 IST next day
  assert.equal(siteHelpers.getKolkataDateString(utcEvening), '2026-11-30');

  const utcMorning = Date.parse('2026-11-29T05:00:00.000Z'); // 10:30 IST same day
  assert.equal(siteHelpers.getKolkataDateString(utcMorning), '2026-11-29');
});

test('validateBannerItem requires title, desktopImg, valid href, and endDate strictly after startDate', () => {
  const invalidMissing = siteHelpers.validateBannerItem({
    id: 'b-1',
    title: '',
    desktopImg: '',
    href: '',
  });
  assert.ok(invalidMissing.title);
  assert.ok(invalidMissing.desktopImg);
  assert.ok(invalidMissing.href);

  const invalidSameDate = siteHelpers.validateBannerItem({
    id: 'b-2',
    title: 'Weekend Offer',
    desktopImg: 'https://example.com/b.jpg',
    href: '/offers',
    startDate: '2026-12-01',
    endDate: '2026-12-01',
  });
  assert.ok(invalidSameDate.endDate);

  const valid = siteHelpers.validateBannerItem({
    id: 'b-3',
    title: 'Winter Build Offer',
    desktopImg: 'https://example.com/desktop.jpg',
    mobileImg: '',
    href: 'https://example.com/sale',
    startDate: '2026-12-01',
    endDate: '2026-12-10',
  });
  assert.deepEqual(valid, {});
});

test('getBannerStatus and getExpiringSoonBanners detect Live, Scheduled, Expired, Hidden, and <=3d expiry', () => {
  const today = '2026-11-29';
  const banners = [
    {
      id: 'live-soon',
      title: 'Ends in 2 days',
      desktopImg: 'https://example.com/1.jpg',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '2026-11-25',
      endDate: '2026-12-01',
      enabled: true,
      order: 0,
      alt: '',
    },
    {
      id: 'live-later',
      title: 'Ends in 10 days',
      desktopImg: 'https://example.com/2.jpg',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '',
      endDate: '2026-12-09',
      enabled: true,
      order: 1,
      alt: '',
    },
    {
      id: 'scheduled',
      title: 'Next month',
      desktopImg: 'https://example.com/3.jpg',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '2026-12-05',
      endDate: '',
      enabled: true,
      order: 2,
      alt: '',
    },
    {
      id: 'expired',
      title: 'Ended yesterday',
      desktopImg: 'https://example.com/4.jpg',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '',
      endDate: '2026-11-28',
      enabled: true,
      order: 3,
      alt: '',
    },
    {
      id: 'hidden',
      title: 'Disabled',
      desktopImg: 'https://example.com/5.jpg',
      mobileImg: '',
      href: '/offers',
      showOnHome: true,
      showOnOffersPage: true,
      startDate: '',
      endDate: '',
      enabled: false,
      order: 4,
      alt: '',
    },
  ];

  assert.equal(siteHelpers.getBannerStatus(banners[0], today), 'live');
  assert.equal(siteHelpers.getBannerStatus(banners[2], today), 'scheduled');
  assert.equal(siteHelpers.getBannerStatus(banners[3], today), 'expired');
  assert.equal(siteHelpers.getBannerStatus(banners[4], today), 'hidden');

  const expiring = siteHelpers.getExpiringSoonBanners(banners, 3, today);
  assert.equal(expiring.length, 1);
  assert.equal(expiring[0].banner.id, 'live-soon');
  assert.equal(expiring[0].daysRemaining, 2);
});

test('filterLiveBannersForStorefront and js/banners.js filter by placement, IST dates, sort order, and cap at 5', () => {
  const bannerLogic = loadBannerLogic();
  const nowMs = Date.parse('2026-11-29T10:00:00.000Z');

  const items = Array.from({ length: 7 }, (_, i) => ({
    id: `ban-${i + 1}`,
    title: `Banner ${i + 1}`,
    alt: `Alt ${i + 1}`,
    desktopImg: `https://example.com/d${i + 1}.jpg`,
    mobileImg: i === 0 ? '' : `https://example.com/m${i + 1}.jpg`,
    href: i === 0 ? 'https://external.example.com/deal' : '/shop?sort=discount',
    showOnHome: i !== 1,
    showOnOffersPage: i !== 2,
    startDate: '2026-11-01',
    endDate: '2026-12-31',
    enabled: i !== 3,
    order: 7 - i,
  }));

  const tsHome = siteHelpers.filterLiveBannersForStorefront(items, 'home', nowMs, 5);
  assert.equal(tsHome.length, 5);
  assert.deepEqual(
    tsHome.map((b) => b.id),
    ['ban-7', 'ban-6', 'ban-5', 'ban-3', 'ban-1']
  );

  const jsOffers = bannerLogic.filterLiveBanners(items, 'offers', nowMs, 5);
  assert.equal(jsOffers.length, 5);
  assert.deepEqual(
    jsOffers.map((b) => b.id),
    ['ban-7', 'ban-6', 'ban-5', 'ban-2', 'ban-1']
  );

  assert.equal(bannerLogic.isExternalHttpUrl('https://external.example.com/deal'), true);
  assert.equal(bannerLogic.isExternalHttpUrl('/offers'), false);
  assert.deepEqual(
    { ...bannerLogic.resolveBannerImages(items[0]) },
    {
      desktopImg: 'https://example.com/d1.jpg',
      mobileImg: 'https://example.com/d1.jpg',
    }
  );
});

test('parseAndValidateBackupJson includes banners in backup summary', () => {
  const ok = siteHelpers.parseAndValidateBackupJson(
    JSON.stringify({
      exportedAt: '2026-11-29T10:00:00.000Z',
      store: 'Computer Galaxy',
      banners: [
        {
          id: 'diwali-1',
          title: 'Diwali Sale',
          desktopImg: 'https://example.com/diwali.jpg',
          mobileImg: 'https://example.com/diwali-m.jpg',
          href: '/offers',
          showOnHome: true,
          showOnOffersPage: true,
          enabled: true,
          order: 0,
        },
      ],
    })
  );
  assert.equal(ok.valid, true);
  assert.equal(ok.banners.length, 1);
  assert.equal(ok.banners[0].id, 'diwali-1');
  assert.equal(ok.banners[0].title, 'Diwali Sale');
});
