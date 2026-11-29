/* About Us page: store story, commitments, stress-test checklist, and storefront contact info. */
(function (PCS) {
  'use strict';
  const { $, esc } = PCS.util;
  const cfg = PCS.config, ui = PCS.ui, icon = PCS.icon;

  ui.mount('about');

  const root = $('#about-root');
  if (!root) return;

  function renderAbout() {
    const a = (PCS.site && PCS.site.content && PCS.site.content.about) || {};
    const head = $('.pagehead');
    if (head) {
      const ey = head.querySelector('.eyebrow');
      const h1 = head.querySelector('h1');
      const intro = head.querySelector('.pagehead > p');
      const story = head.querySelector('.about-story');
      if (ey && a.eyebrow) ey.textContent = a.eyebrow;
      if (h1 && a.heading) h1.textContent = a.heading;
      if (intro && a.intro) intro.textContent = a.intro;
      if (story && Array.isArray(a.storyParagraphs) && a.storyParagraphs.length) {
        story.innerHTML = a.storyParagraphs.map(p => `<p>${esc(p)}</p>`).join('');
      }
    }

    const totalProducts = (PCS.products || []).length;
    const prebuiltCount = (PCS.products || []).filter(p => p.cat === 'prebuilt').length;
    const coreValues = Array.isArray(a.coreValues) && a.coreValues.length ? a.coreValues : (cfg.coreValues || []);

    root.innerHTML = `
      <section class="about-cards" aria-label="Store highlights">
        <article class="panel">
          <div class="about-stat tabular">${totalProducts}+</div>
          <h3>${esc(a.highlight1Title || 'Curated PCs & parts')}</h3>
          <p class="note">${esc(a.highlight1Text || 'Prebuilt desktops, processors, graphics cards, monitors and office hardware ready to order.')}</p>
        </article>
        <article class="panel">
          <div class="about-stat tabular">${prebuiltCount}</div>
          <h3>${esc(a.highlight2Title || 'Purpose-built PC lines')}</h3>
          <p class="note">${esc(a.highlight2Text || 'Tuned for gaming, video editing, multi-screen trading, and everyday office or study workloads.')}</p>
        </article>
        <article class="panel">
          <div class="about-stat tabular">${esc(a.highlight3Badge || '6-point')}</div>
          <h3>${esc(a.highlight3Title || 'Pre-dispatch bench check')}</h3>
          <p class="note">${esc(a.highlight3Text || 'Every assembled system passes CPU, GPU, memory, SSD, airflow and cable-routing verification.')}</p>
        </article>
      </section>

      <section class="about-vm" aria-label="Our Vision and Our Mission">
        <article class="panel">
          <h2>${esc(a.visionTitle || 'Our Vision')}</h2>
          <p>${esc(a.visionText || 'To establish Computer Galaxy as a trusted and recognized computer technology brand through quality products, innovation, customer satisfaction and long-term relationships.')}</p>
        </article>
        <article class="panel">
          <h2>${esc(a.missionTitle || 'Our Mission')}</h2>
          <p>${esc(a.missionText || 'To provide reliable, affordable and high-performance computer solutions with genuine products, transparent pricing and professional customer service across India.')}</p>
        </article>
      </section>

      <section class="two" aria-labelledby="h-about-promise">
        <div>
          <span class="eyebrow">${esc(a.coreValuesEyebrow || 'Core Values')}</span>
          <h2 id="h-about-promise">${esc(a.coreValuesTitle || 'Our Core Values')}</h2>
          <ul class="facts facts--values">
            ${coreValues.map(v => `<li>${icon(v.icon, 22)}<div><strong>${esc(v.title)}</strong></div></li>`).join('')}
          </ul>
        </div>
        <div class="report">
          <h3>${esc(a.testSheetTitle || 'Sample stress-test sheet')}</h3>
          <p class="report__meta">${esc(a.testSheetMeta || 'Every custom and prebuilt PC gets its own signed sheet before packing.')}</p>
          <dl class="sheet">
            ${cfg.testSheet.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}
          </dl>
          <div class="report__sign"><span>Tested by</span><span>Date</span></div>
        </div>
      </section>

      <section class="panel" aria-labelledby="h-about-visit">
        <div class="cta-band__row">
          <div>
            <span class="eyebrow">${esc(a.visitEyebrow || 'Visit Or Talk To Us')}</span>
            <h2 id="h-about-visit">${esc(cfg.name)} ${esc(a.visitSuffix || 'Storefront')}</h2>
            <p class="lead">${(cfg.address || []).map(esc).join(', ')} · ${esc(cfg.hours)}</p>
          </div>
          <div class="btn-row">
            <a class="btn btn--primary" href="/build">Build Your Custom PC</a>
            <a class="btn btn--outline" href="/shop">Shop Now</a>
            <a class="btn btn--outline" href="/contact">Contact Us</a>
          </div>
        </div>
      </section>`;
  }

  renderAbout();

  if (PCS.onSiteUpdate) PCS.onSiteUpdate(renderAbout);
  if (PCS.onCatalogUpdate) PCS.onCatalogUpdate(renderAbout);
})(window.PCS);
