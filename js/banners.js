/* ==========================================================================
   Promotional Offer Banners Renderer & Slider (Home & Offers page)
   - Reads live banners from PCS.banners / PCS.site.banners
   - Evaluates active date windows in Asia/Kolkata (IST)
   - Renders nothing & collapses container when zero matching live banners exist
   - 1 banner: single linked image
   - 2+ banners (max 5): 5s autoplay slider, dots, phone touch swipe,
     pause on hover/focus and when document.hidden is true
   - Responsive <picture> uses mobileImg on <= 768px and desktopImg on > 768px
   ========================================================================== */
(function (root) {
  'use strict';

  var IST_OFFSET_MS = 330 * 60 * 1000;
  var AUTOPLAY_MS = 5000;
  var MAX_LIVE_BANNERS = 5;

  function getKolkataDateString(nowMs) {
    var ms = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var ist = new Date(ms + IST_OFFSET_MS);
    var y = ist.getUTCFullYear();
    var m = String(ist.getUTCMonth() + 1).padStart(2, '0');
    var d = String(ist.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function isBannerLive(banner, todayIst) {
    if (!banner || banner.enabled === false) return false;
    var desktop = String(banner.desktopImg || '').trim();
    if (!desktop) return false;
    var day = todayIst || getKolkataDateString();
    var start = String(banner.startDate || '').trim();
    var end = String(banner.endDate || '').trim();
    if (start && /^\d{4}-\d{2}-\d{2}$/.test(start) && day < start) return false;
    if (end && /^\d{4}-\d{2}-\d{2}$/.test(end) && day > end) return false;
    return true;
  }

  function filterLiveBanners(banners, pageTarget, nowMs, maxCount) {
    if (!Array.isArray(banners) || banners.length === 0) return [];
    var limit = typeof maxCount === 'number' && maxCount > 0 ? maxCount : MAX_LIVE_BANNERS;
    var todayIst = getKolkataDateString(nowMs);
    return banners
      .filter(function (b) {
        return isBannerLive(b, todayIst);
      })
      .filter(function (b) {
        if (pageTarget === 'home') return b.showOnHome !== false;
        if (pageTarget === 'offers') return b.showOnOffersPage !== false;
        return true;
      })
      .slice()
      .sort(function (a, b) {
        var ao = Number(a.order) || 0;
        var bo = Number(b.order) || 0;
        if (ao !== bo) return ao - bo;
        return String(a.title || '').localeCompare(String(b.title || ''));
      })
      .slice(0, limit);
  }

  function isExternalHttpUrl(href) {
    return /^https?:\/\//i.test(String(href || '').trim());
  }

  function sanitizeBannerHref(href) {
    var trimmed = String(href || '').trim();
    if (!trimmed) return '/offers';
    if (/^(\/|#|https?:\/\/)/i.test(trimmed)) return trimmed;
    return '/offers';
  }

  function resolveBannerImages(banner) {
    var desktopImg = String((banner && banner.desktopImg) || '').trim();
    var mobileImg = String((banner && banner.mobileImg) || '').trim() || desktopImg;
    return {
      desktopImg: desktopImg,
      mobileImg: mobileImg
    };
  }

  root.PCS = root.PCS || {};
  root.PCS.bannerLogic = {
    getKolkataDateString: getKolkataDateString,
    isBannerLive: isBannerLive,
    filterLiveBanners: filterLiveBanners,
    isExternalHttpUrl: isExternalHttpUrl,
    sanitizeBannerHref: sanitizeBannerHref,
    resolveBannerImages: resolveBannerImages
  };

  if (typeof document === 'undefined') return;

  var activeCleanups = [];

  function clearActiveCleanups() {
    while (activeCleanups.length) {
      var fn = activeCleanups.pop();
      try {
        fn();
      } catch (_e) {}
    }
  }

  function buildBannerAnchor(banner, index) {
    var imgs = resolveBannerImages(banner);
    var href = sanitizeBannerHref(banner.href);
    var external = isExternalHttpUrl(href);
    var altText = String(banner.alt || banner.title || 'Special offer banner').trim();

    var link = document.createElement('a');
    link.className = 'promo-banners__link';
    link.href = href;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.setAttribute('aria-label', altText);

    var picture = document.createElement('picture');
    picture.className = 'promo-banners__picture';

    var mobileSource = document.createElement('source');
    mobileSource.media = '(max-width: 768px)';
    mobileSource.srcset = imgs.mobileImg;

    var img = document.createElement('img');
    img.className = 'promo-banners__img';
    img.src = imgs.desktopImg;
    img.alt = altText;
    img.decoding = 'async';
    img.loading = index === 0 ? 'eager' : 'lazy';
    img.setAttribute('referrerpolicy', 'no-referrer');

    picture.appendChild(mobileSource);
    picture.appendChild(img);
    link.appendChild(picture);
    return link;
  }

  function mountBannerSlot(container, pageTarget, allBanners) {
    if (!container) return;
    var live = filterLiveBanners(allBanners, pageTarget, Date.now(), MAX_LIVE_BANNERS);

    if (!live.length) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    container.innerHTML = '';
    container.hidden = false;

    var inner = document.createElement('div');
    inner.className = pageTarget === 'home' ? 'wrap promo-banners__wrap' : 'promo-banners__wrap';

    if (live.length === 1) {
      var singleFrame = document.createElement('div');
      singleFrame.className = 'promo-banners__frame promo-banners__frame--single';
      singleFrame.appendChild(buildBannerAnchor(live[0], 0));
      inner.appendChild(singleFrame);
      container.appendChild(inner);
      return;
    }

    var slider = document.createElement('div');
    slider.className = 'promo-banners__slider';
    slider.setAttribute('role', 'region');
    slider.setAttribute('aria-roledescription', 'carousel');
    slider.setAttribute('aria-label', 'Featured promotional banners');

    var viewport = document.createElement('div');
    viewport.className = 'promo-banners__viewport';

    var track = document.createElement('div');
    track.className = 'promo-banners__track';

    live.forEach(function (banner, idx) {
      var slide = document.createElement('div');
      slide.className = 'promo-banners__slide';
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', (idx + 1) + ' of ' + live.length);
      slide.appendChild(buildBannerAnchor(banner, idx));
      track.appendChild(slide);
    });

    viewport.appendChild(track);
    slider.appendChild(viewport);

    var dotsWrap = document.createElement('div');
    dotsWrap.className = 'promo-banners__dots';
    dotsWrap.setAttribute('role', 'tablist');
    dotsWrap.setAttribute('aria-label', 'Choose promotional banner');

    var dots = live.map(function (banner, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-banners__dot';
      btn.setAttribute(
        'aria-label',
        'Show banner ' + (idx + 1) + ' of ' + live.length + (banner.title ? ': ' + banner.title : '')
      );
      btn.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
      if (idx === 0) btn.classList.add('is-active');
      dotsWrap.appendChild(btn);
      return btn;
    });

    slider.appendChild(dotsWrap);
    inner.appendChild(slider);
    container.appendChild(inner);

    var currentIndex = 0;
    var hovered = false;
    var focused = false;
    var autoplayTimer = 0;
    var touchStartX = null;
    var touchStartY = null;
    var blockClickAfterSwipe = false;

    function goTo(nextIdx) {
      var total = live.length;
      currentIndex = ((nextIdx % total) + total) % total;
      track.style.transform = 'translate3d(-' + (currentIndex * 100) + '%, 0, 0)';
      dots.forEach(function (dot, idx) {
        var active = idx === currentIndex;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-current', active ? 'true' : 'false');
      });
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = 0;
      }
    }

    function shouldPause() {
      return hovered || focused || Boolean(document.hidden);
    }

    function startAutoplay() {
      stopAutoplay();
      if (shouldPause()) return;
      autoplayTimer = setInterval(function () {
        if (!shouldPause()) {
          goTo(currentIndex + 1);
        }
      }, AUTOPLAY_MS);
    }

    dots.forEach(function (dot, idx) {
      dot.addEventListener('click', function () {
        goTo(idx);
        startAutoplay();
      });
    });

    function onMouseEnter() {
      hovered = true;
      stopAutoplay();
    }
    function onMouseLeave() {
      hovered = false;
      startAutoplay();
    }
    function onFocusIn() {
      focused = true;
      stopAutoplay();
    }
    function onFocusOut() {
      focused = false;
      startAutoplay();
    }
    function onVisibilityChange() {
      if (document.hidden) {
        stopAutoplay();
      } else {
        startAutoplay();
      }
    }

    function onTouchStart(e) {
      if (!e.touches || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }

    function onTouchEnd(e) {
      if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      var dy = e.changedTouches[0].clientY - (touchStartY || 0);
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        blockClickAfterSwipe = true;
        setTimeout(function () {
          blockClickAfterSwipe = false;
        }, 250);
        goTo(dx < 0 ? currentIndex + 1 : currentIndex - 1);
        startAutoplay();
      }
    }

    function onClickCapture(e) {
      if (blockClickAfterSwipe) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    slider.addEventListener('mouseenter', onMouseEnter);
    slider.addEventListener('mouseleave', onMouseLeave);
    slider.addEventListener('focusin', onFocusIn);
    slider.addEventListener('focusout', onFocusOut);
    viewport.addEventListener('touchstart', onTouchStart, { passive: true });
    viewport.addEventListener('touchend', onTouchEnd, { passive: true });
    viewport.addEventListener('click', onClickCapture, true);
    document.addEventListener('visibilitychange', onVisibilityChange);

    goTo(0);
    startAutoplay();

    activeCleanups.push(function () {
      stopAutoplay();
      slider.removeEventListener('mouseenter', onMouseEnter);
      slider.removeEventListener('mouseleave', onMouseLeave);
      slider.removeEventListener('focusin', onFocusIn);
      slider.removeEventListener('focusout', onFocusOut);
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('click', onClickCapture, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
  }

  function renderAllBannerSlots() {
    clearActiveCleanups();
    var allBanners =
      (root.PCS && (root.PCS.banners || (root.PCS.site && root.PCS.site.banners))) || [];
    var homeEl = document.getElementById('home-banners');
    var offersEl = document.getElementById('offers-banners');
    if (homeEl) mountBannerSlot(homeEl, 'home', allBanners);
    if (offersEl) mountBannerSlot(offersEl, 'offers', allBanners);
  }

  renderAllBannerSlots();

  if (root.PCS && typeof root.PCS.onSiteUpdate === 'function') {
    root.PCS.onSiteUpdate(renderAllBannerSlots);
  }
})(typeof window !== 'undefined' ? window : globalThis);
