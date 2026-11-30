/* Home page: PC finder, category image tiles, best sellers & deals carousels, builder, EMI, steps, brands, FAQ. */
(function (PCS) {
  'use strict';
  const { $, $$, esc, money, short, emi } = PCS.util;
  const cfg = PCS.config, icon = PCS.icon, ui = PCS.ui, store = PCS.store;

  ui.mount('home');
  const monthly = price => emi(price, 12, cfg.emi.annualInterestPct);

  function getHomeContent() {
    return (PCS.site && PCS.site.content && PCS.site.content.home) || {};
  }

  function drawProofPoints() {
    const h = getHomeContent();
    const pts = Array.isArray(h.finderProofPoints) && h.finderProofPoints.length
      ? h.finderProofPoints
      : ['Genuine & Quality Products', 'Customized Intel & AMD PC Builds', 'Product Warranty & Support'];
    const proofEl = $('#proof');
    if (proofEl) {
      proofEl.innerHTML = pts.map(t => `<li>${icon('checkcircle', 18)}<span>${esc(t)}</span></li>`).join('');
    }
  }
  drawProofPoints();

  /* ---------- PC finder (use + budget -> best prebuilt PC that fits) ---------- */
  let pcs = PCS.products.filter(p => p.cat === 'prebuilt' && p.stock);
  let prices = pcs.map(p => p.price);
  let MIN = prices.length ? Math.floor(Math.min.apply(null, prices) / 10000) * 10000 : 20000;
  let MAX = prices.length ? Math.ceil(Math.max.apply(null, prices) / 10000) * 10000 : 150000;
  const state = { use: 'gaming', budget: PCS.util.clamp(70000, MIN, MAX) };
  const PART_LABELS = [['cpu', 'Processor'], ['gpu', 'Graphics'], ['ram', 'Memory'], ['ssd', 'Storage'], ['psu', 'Power supply'], ['case', 'Cabinet']];

  const tuner = $('#tuner');
  tuner.innerHTML = `
    <p class="tuner__label" id="use-label">What will you use it for?</p>
    <div class="uses" role="group" aria-labelledby="use-label">
      ${PCS.uses.map(u => `<button class="use" type="button" data-use="${u.id}" aria-pressed="false">${icon(u.icon, 22)}<span>${u.label}</span></button>`).join('')}
    </div>
    <div class="tuner__budget">
      <label class="tuner__label" for="budget" style="margin:0">Your budget</label>
      <output class="tuner__amount tabular" id="budget-out" for="budget"></output>
    </div>
    <input class="range" id="budget" type="range" min="${MIN}" max="${MAX}" step="1000" value="${state.budget}">
    <div class="range-ends tabular" id="tuner-ends"><span>${short(MIN)}</span><span>${short(MAX)}</span></div>
    <div class="tuner__result" id="tuner-result" aria-live="polite"></div>`;

  const slider = $('#budget', tuner), out = $('#budget-out', tuner), result = $('#tuner-result', tuner);

  function drawTuner() {
    pcs = PCS.products.filter(p => p.cat === 'prebuilt' && p.stock);
    prices = pcs.map(p => p.price);
    MIN = prices.length ? Math.floor(Math.min.apply(null, prices) / 10000) * 10000 : 20000;
    MAX = prices.length ? Math.ceil(Math.max.apply(null, prices) / 10000) * 10000 : 150000;
    if (MAX <= MIN) MAX = MIN + 10000;
    state.budget = PCS.util.clamp(state.budget, MIN, MAX);
    slider.min = String(MIN);
    slider.max = String(MAX);
    const ends = $('#tuner-ends', tuner);
    if (ends) ends.innerHTML = `<span>${short(MIN)}</span><span>${short(MAX)}</span>`;

    const use = PCS.useById[state.use];
    $$('.use', tuner).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.use === state.use)));
    out.textContent = money(state.budget);
    slider.value = state.budget;
    slider.style.setProperty('--pct', ((state.budget - MIN) / (MAX - MIN) * 100) + '%');

    const list = pcs.filter(p => p.use === state.use).sort((a, b) => a.price - b.price);
    const fit = list.filter(p => p.price <= state.budget);
    const best = fit[fit.length - 1];
    if (!best) {
      const first = list[0];
      if (!first) {
        result.innerHTML = `<div class="tuner__note"><p>No ${use.label.toLowerCase()} PCs are currently in stock.</p></div>`;
        return;
      }
      result.innerHTML = `<div class="tuner__note"><p>No ${use.label.toLowerCase()} PC fits ${money(state.budget)}. They start at ${money(first.price)}.</p>
        <p style="margin-top:12px"><button class="btn btn--primary btn--sm" type="button" data-budget="${first.price}">Show the ${money(first.price)} PC</button></p></div>`;
      return;
    }
    const rows = PART_LABELS.filter(([k]) => best.parts && best.parts[k]).map(([k, label]) => `<div><dt>${label}</dt><dd>${esc(best.parts[k])}</dd></div>`).join('');
    result.innerHTML = `
      <div class="tuner__art">${PCS.art(best)}</div>
      <div class="tuner__detail">
        <h3>${esc(best.name)}</h3>
        <dl class="sheet sheet--navy">${rows}</dl>
        <p class="tuner__price"><strong class="tabular">${money(best.price)}</strong>${best.mrp > best.price ? `<s class="tabular">${money(best.mrp)}</s>` : ''}
          <span>EMI from ${money(monthly(best.price))}/mo for 12 months</span></p>
        <div class="btn-row">
          <a class="btn btn--primary btn--sm" href="/product?id=${encodeURIComponent(best.id)}">See this PC</a>
          <button class="btn btn--outline-white btn--sm" type="button" data-add="${esc(best.id)}">Add to cart</button>
        </div>
      </div>`;
  }
  tuner.addEventListener('click', e => {
    const u = e.target.closest('[data-use]');
    if (u) { state.use = u.dataset.use; drawTuner(); return; }
    const b = e.target.closest('[data-budget]');
    if (b) { state.budget = Number(b.dataset.budget); drawTuner(); }
  });
  slider.addEventListener('input', () => { state.budget = Number(slider.value); drawTuner(); });
  drawTuner();

  /* ---------- Categories: large image tiles with label below ---------- */
  function drawCategories() {
    const countIn = id => PCS.products.filter(p => p.cat === id).length;
    const cats = (PCS.categories || []).filter(c => c.id !== 'other' || countIn('other') > 0);
    $('#cats').innerHTML = `
      <div class="cat-grid">
        ${cats.map(c => `
          <a class="cat-tile" href="/shop?cat=${encodeURIComponent(c.id)}">
            ${PCS.categoryArt(c)}
            <div class="cat-tile__label">
              <strong>${esc(c.label)}</strong>
              <small>${countIn(c.id)} products</small>
            </div>
          </a>`).join('')}
      </div>`;
  }
  drawCategories();

  /* ---------- Carousel helper (prev/next arrows + live counter) ---------- */
  function wireCarousel(railEl, prevBtn, nextBtn, counterEl) {
    if (!railEl || !prevBtn || !nextBtn || !counterEl) return;

    function updateMeta() {
      const cards = $$('.card', railEl);
      const total = cards.length;
      if (!total) {
        counterEl.textContent = '0 / 0';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        return;
      }
      const cardW = cards[0].getBoundingClientRect().width || 280;
      const gap = 20;
      const step = cardW + gap;
      const visible = Math.max(1, Math.round(railEl.clientWidth / step));
      const idx = Math.min(total - 1, Math.max(0, Math.round(railEl.scrollLeft / step)));
      const end = Math.min(total, idx + visible);
      counterEl.textContent = (idx + 1) + '–' + end + ' of ' + total;
      prevBtn.disabled = railEl.scrollLeft <= 4;
      nextBtn.disabled = railEl.scrollLeft + railEl.clientWidth >= railEl.scrollWidth - 4;
    }

    function scrollByCard(dir) {
      const first = railEl.querySelector('.card');
      const step = first ? (first.getBoundingClientRect().width + 20) * 2 : 560;
      railEl.scrollBy({ left: dir * step, behavior: PCS.util.prefersReducedMotion() ? 'auto' : 'smooth' });
    }

    prevBtn.addEventListener('click', () => scrollByCard(-1));
    nextBtn.addEventListener('click', () => scrollByCard(1));
    railEl.addEventListener('scroll', updateMeta, { passive: true });
    window.addEventListener('resize', updateMeta);
    setTimeout(updateMeta, 0);
    return updateMeta;
  }

  /* ---------- Best sellers (scroll-snap carousel + tabs) ---------- */
  const groupOf = p => (PCS.catById && PCS.catById[p.cat] && PCS.catById[p.cat].group) || '';
  const TABS = [
    { id: 'gaming', label: 'Gaming PCs', pick: p => p.cat === 'prebuilt' && p.use === 'gaming' },
    { id: 'editing', label: 'Editing PCs', pick: p => p.cat === 'prebuilt' && p.use === 'editing' },
    { id: 'trading', label: 'Trading PCs', pick: p => p.cat === 'prebuilt' && p.use === 'trading' },
    { id: 'office', label: 'Office & study PCs', pick: p => p.cat === 'prebuilt' && p.use === 'office' },
    { id: 'parts', label: 'Components', pick: p => groupOf(p) === 'parts' },
    { id: 'gear', label: 'Peripherals', pick: p => groupOf(p) === 'gear' }
  ];
  function topItems(pick) {
    const all = PCS.products.filter(p => p.stock && pick(p));
    const best = all.filter(p => p.tags.includes('best'));
    const rest = all.filter(p => !p.tags.includes('best')).sort((a, b) => PCS.discount(b) - PCS.discount(a));
    return best.concat(rest).slice(0, 8);
  }
  let tab = 'gaming';
  const bestRail = $('#best-grid');
  const updateBestCarousel = wireCarousel(bestRail, $('#best-prev'), $('#best-next'), $('#best-counter'));

  function drawBest() {
    $('#best-tabs').innerHTML = TABS.map(t => `<button class="chip" type="button" data-tab="${t.id}" aria-pressed="${t.id === tab}">${esc(t.label)}</button>`).join('');
    const t = TABS.filter(x => x.id === tab)[0];
    bestRail.innerHTML = topItems(t.pick).map(ui.card).join('');
    bestRail.scrollLeft = 0;
    ui.refresh();
    if (updateBestCarousel) updateBestCarousel();
  }
  $('#best-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) { tab = b.dataset.tab; drawBest(); $('#best-tabs [aria-pressed="true"]').focus(); }
  });
  drawBest();

  /* ---------- Biggest discounts (scroll-snap carousel) ---------- */
  const dealsRail = $('#deals');
  const updateDealsCarousel = wireCarousel(dealsRail, $('#deals-prev'), $('#deals-next'), $('#deals-counter'));
  function drawDeals() {
    dealsRail.innerHTML = PCS.products
      .filter(p => p.stock && PCS.discount(p) > 0)
      .sort((a, b) => PCS.discount(b) - PCS.discount(a))
      .slice(0, 10)
      .map(ui.card)
      .join('');
    if (updateDealsCarousel) updateDealsCarousel();
  }
  drawDeals();

  /* ---------- Recently viewed ---------- */
  function drawRecent() {
    const recent = store.recent.list();
    if (recent.length) {
      $('#recent-sec').hidden = false;
      $('#recent').innerHTML = recent.slice(0, 8).map(ui.card).join('');
    }
  }
  drawRecent();

  function syncHomeSections() {
    const h = getHomeContent();
    const quoteHref = PCS.wa('Hello Computer Galaxy, I would like a quotation. My requirement: \nMy budget: ');

    const finderCopy = $('.hero__copy');
    if (finderCopy) {
      const ey = finderCopy.querySelector('.eyebrow');
      const ti = finderCopy.querySelector('.hero__title');
      const pd = finderCopy.querySelector('p');
      const c1 = finderCopy.querySelector('.btn--primary');
      const c2 = $('#finder-wa');
      if (ey && h.finderEyebrow) ey.textContent = h.finderEyebrow;
      if (ti && h.finderTitle) ti.textContent = h.finderTitle;
      if (pd && h.finderDescription) pd.textContent = h.finderDescription;
      if (c1 && h.finderPrimaryCta) c1.textContent = h.finderPrimaryCta;
      if (c2) {
        c2.href = quoteHref;
        if (h.finderSecondaryCta) c2.textContent = h.finderSecondaryCta;
      }
    }

    const catSec = $('#h-cats') && $('#h-cats').closest('section');
    if (catSec) {
      const ey = catSec.querySelector('.eyebrow');
      const ti = $('#h-cats');
      const mo = catSec.querySelector('.more');
      if (ey && h.categoriesEyebrow) ey.textContent = h.categoriesEyebrow;
      if (ti && h.categoriesTitle) ti.textContent = h.categoriesTitle;
      if (mo && h.categoriesLinkText) mo.textContent = h.categoriesLinkText;
    }

    const bestSec = $('#h-best') && $('#h-best').closest('section');
    if (bestSec) {
      const ey = bestSec.querySelector('.eyebrow');
      const ti = $('#h-best');
      const pd = bestSec.querySelector('.block__head p');
      if (ey && h.bestEyebrow) ey.textContent = h.bestEyebrow;
      if (ti && h.bestTitle) ti.textContent = h.bestTitle;
      if (pd && h.bestSubtitle) pd.textContent = h.bestSubtitle;
    }

    const dealSec = $('#h-deals') && $('#h-deals').closest('section');
    if (dealSec) {
      const ey = dealSec.querySelector('.eyebrow');
      const ti = $('#h-deals');
      const pd = dealSec.querySelector('.block__head p');
      const mo = dealSec.querySelector('.more');
      if (ey && h.dealsEyebrow) ey.textContent = h.dealsEyebrow;
      if (ti && h.dealsTitle) ti.textContent = h.dealsTitle;
      if (pd && h.dealsSubtitle) pd.textContent = h.dealsSubtitle;
      if (mo && h.dealsLinkText) mo.textContent = h.dealsLinkText;
    }

    const buildSec = $('#h-build') && $('#h-build').closest('section');
    if (buildSec) {
      const ey = buildSec.querySelector('.eyebrow');
      const ti = $('#h-build');
      const pd = buildSec.querySelector('.banner__copy p');
      const b1 = buildSec.querySelector('.banner__copy .btn--primary');
      const b2 = $('#build-wa');
      if (ey && h.builderEyebrow) ey.textContent = h.builderEyebrow;
      if (ti && h.builderTitle) ti.textContent = h.builderTitle;
      if (pd && h.builderDescription) pd.textContent = h.builderDescription;
      if (b1 && h.builderPrimaryCta) b1.textContent = h.builderPrimaryCta;
      if (b2) {
        b2.href = quoteHref;
        if (h.builderSecondaryCta) b2.textContent = h.builderSecondaryCta;
      }
    }

    const factsSec = $('#h-facts') && $('#h-facts').closest('section');
    if (factsSec) {
      const ey = factsSec.querySelector('.eyebrow');
      const ti = $('#h-facts');
      const pd = factsSec.querySelector('.block__head p');
      if (ey && h.specialitiesEyebrow) ey.textContent = h.specialitiesEyebrow;
      if (ti && h.specialitiesTitle) ti.textContent = h.specialitiesTitle;
      if (pd && h.specialitiesDescription) pd.textContent = h.specialitiesDescription;
    }
    const specsList = Array.isArray(h.specialities) && h.specialities.length ? h.specialities : (cfg.specialities || []);
    $('#facts').innerHTML = specsList.map(c => `<li class="panel speciality-card">${icon(c.icon, 22)}<strong>${esc(c.title)}</strong></li>`).join('');

    const emiSec = $('#h-emi') && $('#h-emi').closest('section');
    if (emiSec) {
      const ey = emiSec.querySelector('.eyebrow');
      const ti = $('#h-emi');
      const pd = emiSec.querySelector('.block__head p');
      if (ey && h.emiEyebrow) ey.textContent = h.emiEyebrow;
      if (ti && h.emiTitle) ti.textContent = h.emiTitle;
      if (pd && h.emiSubtitle) pd.textContent = h.emiSubtitle;
    }

    const stepsSec = $('#h-steps') && $('#h-steps').closest('section');
    if (stepsSec) {
      const ey = stepsSec.querySelector('.eyebrow');
      const ti = $('#h-steps');
      if (ey && h.stepsEyebrow) ey.textContent = h.stepsEyebrow;
      if (ti && h.stepsTitle) ti.textContent = h.stepsTitle;
    }
    const stepsList = Array.isArray(h.steps) && h.steps.length ? h.steps : (cfg.steps || []);
    $('#steps').innerHTML = stepsList.map(s => `<li><strong>${esc(s.title)}</strong><span>${esc(s.text)}</span></li>`).join('');

    const brandsSec = $('#h-brands') && $('#h-brands').closest('section');
    if (brandsSec) {
      const ey = brandsSec.querySelector('.eyebrow');
      const ti = $('#h-brands');
      if (ey && h.brandsEyebrow) ey.textContent = h.brandsEyebrow;
      if (ti && h.brandsTitle) ti.textContent = h.brandsTitle;
    }

    const recentSec = $('#recent-sec');
    if (recentSec) {
      const ey = recentSec.querySelector('.eyebrow');
      const ti = $('#h-recent');
      if (ey && h.recentEyebrow) ey.textContent = h.recentEyebrow;
      if (ti && h.recentTitle) ti.textContent = h.recentTitle;
    }

    const faqSec = $('#h-faq') && $('#h-faq').closest('section');
    if (faqSec) {
      const ey = faqSec.querySelector('.eyebrow');
      const ti = $('#h-faq');
      const ld = faqSec.querySelector('.lead');
      const cl = faqSec.querySelector('.faq__close');
      if (ey && h.faqEyebrow) ey.textContent = h.faqEyebrow;
      if (ti && h.faqTitle) ti.textContent = h.faqTitle;
      if (ld && h.faqSubtitle) ld.textContent = h.faqSubtitle;
      if (cl && (h.faqClosingPrefix || h.faqClosingWaText || h.faqClosingContactText)) {
        const prefix = esc(h.faqClosingPrefix || 'Still have questions?');
        const waTxt = esc(h.faqClosingWaText || 'Message us on WhatsApp');
        const ctTxt = esc(h.faqClosingContactText || 'visit the contact page');
        cl.innerHTML = `${prefix} <a id="faq-wa" href="${esc(PCS.wa('Hi, I have a question.'))}" target="_blank" rel="noopener noreferrer">${waTxt}</a> or <a href="/contact">${ctTxt}</a>.`;
      }
    }
    const faqList = Array.isArray(h.faq) && h.faq.length ? h.faq : (cfg.faq || []);
    $('#faq').innerHTML = faqList.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
    const faqWa = $('#faq-wa');
    if (faqWa) faqWa.href = PCS.wa('Hi, I have a question.');

    const ctaSec = $('#h-help') && $('#h-help').closest('section');
    if (ctaSec) {
      const ey = ctaSec.querySelector('.eyebrow');
      const ti = $('#h-help');
      const pd = ctaSec.querySelector('p');
      const c1 = $('#cta-wa');
      const c2 = ctaSec.querySelector('.btn--outline-white');
      if (ey && h.ctaEyebrow) ey.textContent = h.ctaEyebrow;
      if (ti && h.ctaTitle) ti.textContent = h.ctaTitle;
      if (pd && h.ctaDescription) pd.textContent = h.ctaDescription;
      if (c1) {
        c1.href = quoteHref;
        if (h.ctaPrimaryText) c1.textContent = h.ctaPrimaryText;
      }
      if (c2 && h.ctaSecondaryText) c2.textContent = h.ctaSecondaryText;
    }

    drawProofPoints();
  }

  /* ---------- Build banner ---------- */
  [['cpu', 'Processor & board', 'Same socket'], ['ram', 'Memory', 'DDR4 or DDR5 match'], ['case', 'Cabinet', 'Board size fits'],
   ['fan', 'CPU cooler', 'Mounts on socket'], ['psu', 'Power supply', 'Watts to spare']].forEach((r, i) => {
    $('#slot-' + (i + 1)).innerHTML = `${icon(r[0], 20)}<strong>${r[1]}</strong><span>${r[2]}</span>`;
  });

  /* ---------- EMI calculator ---------- */
  const tenures = cfg.emi.tenures, rate = cfg.emi.annualInterestPct;
  const calc = { price: 50000, months: tenures[tenures.length - 1] };
  $('#calc').innerHTML = `
    <div>
      <label class="field-label" for="emi-price">PC price</label>
      <output class="calc__amount tabular" id="emi-amount" for="emi-price"></output>
      <input class="range range--light" id="emi-price" type="range" min="10000" max="200000" step="1000" value="${calc.price}">
      <div class="range-ends tabular"><span>${short(10000)}</span><span>${short(200000)}</span></div>
      <p class="field-label" style="margin-top:22px" id="emi-ten">Pay over</p>
      <div class="chips" role="group" aria-labelledby="emi-ten">${tenures.map(m => `<button class="chip" type="button" data-months="${m}" aria-pressed="false">${m} months</button>`).join('')}</div>
    </div>
    <div class="calc__out">
      <span class="note">You pay about</span>
      <strong class="tabular" id="emi-out"></strong>
      <p id="emi-note"></p>
      <a class="btn btn--primary btn--sm" id="emi-link" href="/shop?cat=prebuilt">See PCs in this budget</a>
    </div>`;
  function drawCalc() {
    const s = $('#emi-price');
    $('#emi-amount').textContent = money(calc.price);
    s.style.setProperty('--pct', ((calc.price - 10000) / 190000 * 100) + '%');
    $$('#calc [data-months]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.months) === calc.months)));
    const m = emi(calc.price, calc.months, rate);
    $('#emi-out').textContent = money(m) + ' / mo';
    $('#emi-note').textContent = (rate ? `For ${calc.months} months at ${rate}% a year. Total ${money(m * calc.months)}.` : `For ${calc.months} months with no interest: the price divided by the months.`) +
      ' Approval and tenure depend on your bank or EMI partner.';
    $('#emi-link').href = '/shop?cat=prebuilt&max=' + calc.price;
  }
  $('#emi-price').addEventListener('input', e => { calc.price = Number(e.target.value); drawCalc(); });
  $('#calc').addEventListener('click', e => {
    const b = e.target.closest('[data-months]');
    if (b) { calc.months = Number(b.dataset.months); drawCalc(); }
  });
  drawCalc();

  /* ---------- Brands we stock ---------- */
  const BRAND_COLORS = {
    AMD: '#ED1C24',
    Intel: '#0071C5',
    NVIDIA: '#76B900',
    ASUS: '#00539B',
    MSI: '#FF0000',
    Gigabyte: '#F26522',
    Corsair: '#E8B948',
    CoolerMaster: '#7C4DFF',
    'Cooler Master': '#7C4DFF',
    DeepCool: '#00BFA5',
    Crucial: '#0077C8',
    Kingston: '#D71920',
    Samsung: '#1428A0',
    WD: '#00629B',
    Seagate: '#6EBE49',
    Logitech: '#00B8FC',
    LG: '#A50034',
    HP: '#0096D6',
    Dell: '#007DB8',
    Lenovo: '#E2231A',
    Antec: '#F59E0B',
    Zebronics: '#10B981'
  };

  function drawBrands() {
    const el = $('#brands');
    if (!el) return;
    el.innerHTML = (PCS.brands || []).map(b => {
      const color = BRAND_COLORS[b] || '#E8B948';
      return `<a class="brand-logo" href="/shop?brand=${encodeURIComponent(b)}" style="--brand-color:${esc(color)}">${icon('cpu', 22, 'brand-logo__mark')}<span>${esc(b)}</span></a>`;
    }).join('');
  }
  drawBrands();

  syncHomeSections();

  if (PCS.onSiteUpdate) {
    PCS.onSiteUpdate(function () {
      syncHomeSections();
      drawCategories();
      drawBest();
      drawDeals();
      ui.refresh();
    });
  }

  if (PCS.onCatalogUpdate) {
    PCS.onCatalogUpdate(function () {
      drawTuner();
      drawCategories();
      drawBest();
      drawDeals();
      drawRecent();
      drawBrands();
      ui.refresh();
    });
  }

  ui.refresh();
})(window.PCS);
