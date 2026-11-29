/* Contact page: Computer Galaxy business card, action buttons, Google Map, and enquiry form.
   Exports pure validation & message helpers on PCS.contactLogic for unit testing. */
(function (PCS) {
  'use strict';

  function buildTelHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  function buildWhatsAppHref(whatsappNumber, text) {
    return 'https://wa.me/' + encodeURIComponent(String(whatsappNumber || '').replace(/\D/g, '')) +
      '?text=' + encodeURIComponent(text || '');
  }

  function buildDirectionsHref(mapsQuery) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(mapsQuery || '');
  }

  function buildMapEmbedUrl(mapsQuery, mapsEmbedUrl) {
    const custom = String(mapsEmbedUrl || '').trim();
    if (custom) return custom;
    return 'https://www.google.com/maps?q=' + encodeURIComponent(mapsQuery || '') + '&output=embed';
  }

  function buildOpenMapsHref(mapsQuery) {
    return 'https://www.google.com/maps?q=' + encodeURIComponent(mapsQuery || '');
  }

  function validateEnquiry(values) {
    const v = values || {};
    const errors = {};
    const name = String(v.name || '').trim();
    const phone = String(v.phone || '').trim().replace(/[\s-]/g, '');
    const email = String(v.email || '').trim();
    const pin = String(v.pin || '').trim();
    const budget = String(v.budget || '').trim();

    if (name.length < 2) errors.name = 'Enter your full name.';
    if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter a 10-digit Indian mobile number starting with 6 to 9.';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
    if (pin && !/^\d{6}$/.test(pin)) errors.pin = 'Enter a 6-digit PIN code.';
    if (budget && !/^\d+$/.test(budget)) errors.budget = 'Enter numbers only for budget.';

    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function buildEnquiryMessage(values) {
    const v = values || {};
    const lines = ['Hello Computer Galaxy, I would like to make an enquiry.'];
    const pairs = [
      ['Full Name', v.name],
      ['Mobile Number', v.phone],
      ['Email Address', v.email],
      ['City & State', v.city],
      ['PIN Code', v.pin],
      ['Required PC Configuration', v.config],
      ['Budget', String(v.budget || '').trim() ? '₹' + String(v.budget || '').trim() : ''],
      ['Message', v.msg]
    ];
    pairs.forEach(function (pair) {
      const val = String(pair[1] || '').trim();
      if (val) lines.push(pair[0] + ': ' + val);
    });
    return lines.join('\n');
  }

  PCS.contactLogic = {
    buildTelHref: buildTelHref,
    buildWhatsAppHref: buildWhatsAppHref,
    buildDirectionsHref: buildDirectionsHref,
    buildMapEmbedUrl: buildMapEmbedUrl,
    buildOpenMapsHref: buildOpenMapsHref,
    validateEnquiry: validateEnquiry,
    buildEnquiryMessage: buildEnquiryMessage
  };

  if (typeof document === 'undefined' || !PCS.ui) return;

  const { $, esc } = PCS.util;
  const ui = PCS.ui, icon = PCS.icon;
  const COOLDOWN_KEY = 'cg.enquiry.lastSubmitAt';
  const COOLDOWN_MS = 30000;

  ui.mount('contact');

  function getLiveContactData() {
    const cc = (PCS.site && PCS.site.content && PCS.site.content.contact) || {};
    const st = (PCS.site && PCS.site.settings) || {};
    const base = PCS.contact || {};
    const phones = (Array.isArray(cc.phones) && cc.phones.length)
      ? cc.phones
      : (Array.isArray(base.phones) && base.phones.length ? base.phones : ['+91 7014443922', '+91 8852834882', '+91 7425961962']);
    return {
      eyebrow: cc.eyebrow || 'CONTACT US',
      heading: cc.heading || 'We Are Here to Help You',
      intro: cc.intro || 'Contact Computer Galaxy for custom PC builds, gaming computers, computer components, quotations, product enquiries and technical support.',
      businessName: cc.businessName || 'COMPUTER GALAXY',
      registrationLine: cc.registrationLine || 'GST Registered Firm',
      owner: cc.owner || 'Owner: Ravi Kumar',
      gstin: cc.gstin || 'GSTIN: 08BYFPP8432H1Z3',
      addressTitle: cc.addressTitle || 'Our Store Address:',
      addressLines: (Array.isArray(cc.addressLines) && cc.addressLines.length)
        ? cc.addressLines
        : [
            'Shop No. 26, 27, 28, 29, 30, 31, 32 & 33,',
            'Iskon Plaza, Near Weblink Computer,',
            'Sirohi – 307001, Rajasthan, India.'
          ],
      phonesTitle: cc.phonesTitle || 'Call & WhatsApp:',
      phones: phones,
      emailTitle: cc.emailTitle || 'Email:',
      email: cc.email || base.email || st.email || 'computergalaxysirohi@gmail.com',
      deliveryLine: cc.deliveryLine || 'Delivery: All India Delivery Available',
      socialHandle: cc.socialHandle || 'YouTube | Facebook | Instagram: @weblinkittech',
      formTitle: cc.formTitle || 'Contact Form',
      formNote: cc.formNote || 'After you press Submit Enquiry, choose WhatsApp or email to send it to us.',
      whatsappNumber: st.whatsappNumber || base.whatsappNumber || (PCS.config && PCS.config.whatsapp) || '917014443922',
      mapsQuery: st.mapsQuery || base.mapsQuery || 'Iskon Plaza, Near Weblink Computer, Sirohi 307001, Rajasthan, India',
      mapsEmbedUrl: st.mapsEmbedUrl !== undefined ? st.mapsEmbedUrl : (base.mapsEmbedUrl || '')
    };
  }

  let lastMapSig = '';

  function renderContact() {
    const data = getLiveContactData();

    const head = $('.pagehead');
    if (head) {
      const ey = head.querySelector('.eyebrow');
      const h1 = head.querySelector('h1');
      const p = head.querySelector('p');
      if (ey) ey.textContent = data.eyebrow;
      if (h1) h1.textContent = data.heading;
      if (p) p.textContent = data.intro;
    }

    const visitTitle = $('#h-visit');
    if (visitTitle) visitTitle.textContent = data.businessName;

    const infoEl = $('#contact-info');
    if (infoEl) {
      infoEl.innerHTML = `
        <div>${icon('shield', 22)}<span>${esc(data.registrationLine)}</span></div>
        <div>${icon('user', 22)}<span>${esc(data.owner)}</span></div>
        <div>${icon('receipt', 22)}<span>${esc(data.gstin)}</span></div>
        <div>${icon('pin', 22)}<span><strong>${esc(data.addressTitle)}</strong><br>${data.addressLines.map(esc).join('<br>')}</span></div>
        <div>${icon('phone', 22)}<span><strong>${esc(data.phonesTitle)}</strong><br>${data.phones.map(p => `<a href="${esc(buildTelHref(p))}">${esc(p)}</a>`).join('<br>')}</span></div>
        <div>${icon('mail', 22)}<span><strong>${esc(data.emailTitle)}</strong><br><a href="mailto:${esc(data.email)}">${esc(data.email)}</a></span></div>
        <div>${icon('truck', 22)}<span>${esc(data.deliveryLine)}</span></div>
        <div>${icon('youtube', 22)}<span>${esc(data.socialHandle)}</span></div>`;
    }

    const actionsEl = $('#contact-actions');
    if (actionsEl) {
      const firstPhone = data.phones[0] || '+91 7014443922';
      actionsEl.innerHTML = `
        <a class="btn btn--primary" href="${esc(buildTelHref(firstPhone))}">Call Now</a>
        <a class="btn btn--outline" href="${esc(buildWhatsAppHref(data.whatsappNumber, 'Hello Computer Galaxy, I need help with: '))}" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
        <a class="btn btn--outline" href="mailto:${esc(data.email)}">Send Email</a>
        <a class="btn btn--outline" href="${esc(buildDirectionsHref(data.mapsQuery))}" target="_blank" rel="noopener noreferrer">Get Directions</a>`;
    }

    const mapEl = $('#contact-map');
    const nextMapSig = data.mapsQuery + '|' + data.mapsEmbedUrl;
    if (mapEl && nextMapSig !== lastMapSig) {
      lastMapSig = nextMapSig;
      mapEl.innerHTML = `<iframe title="${esc(data.businessName)} store location" src="${esc(buildMapEmbedUrl(data.mapsQuery, data.mapsEmbedUrl))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
    }
    const openMapsEl = $('#open-maps');
    if (openMapsEl) {
      openMapsEl.href = buildOpenMapsHref(data.mapsQuery);
    }

    const reqHead = $('#h-req');
    if (reqHead) reqHead.textContent = data.formTitle;
    const reqNote = $('#req-form .note');
    if (reqNote) reqNote.textContent = data.formNote;
  }

  renderContact();
  if (PCS.onSiteUpdate) {
    PCS.onSiteUpdate(renderContact);
  }

  const form = $('#req-form'), done = $('#req-done');
  if (!form || !done) return;

  const FIELD_IDS = ['name', 'phone', 'email', 'city', 'pin', 'config', 'budget', 'msg'];

  function readValues() {
    const out = {};
    FIELD_IDS.forEach(id => {
      const el = $('#f-' + id);
      out[id] = el ? el.value : '';
    });
    return out;
  }

  function showCompletionPanel(values) {
    const data = getLiveContactData();
    const message = buildEnquiryMessage(values);
    $('#send-wa').href = buildWhatsAppHref(data.whatsappNumber, message);
    $('#send-mail').href = 'mailto:' + data.email + '?subject=' + encodeURIComponent('Enquiry from website') + '&body=' + encodeURIComponent(message);
    form.hidden = true;
    done.hidden = false;
    $('#send-wa').focus();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const rateEl = $('#fe-rate');
    if (rateEl) rateEl.textContent = '';

    const values = readValues();
    const check = validateEnquiry(values);
    let firstInvalid = null;

    FIELD_IDS.forEach(id => {
      const input = $('#f-' + id);
      const errEl = $('#fe-' + id);
      const msg = check.errors[id] || '';
      if (input) input.setAttribute('aria-invalid', String(Boolean(msg)));
      if (errEl) errEl.textContent = msg;
      if (msg && !firstInvalid && input) firstInvalid = input;
    });

    if (!check.ok) {
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // Hidden honeypot: silently show confirmation without saving spam to Firestore
    const trap = $('#f-company');
    if (trap && String(trap.value || '').trim().length > 0) {
      showCompletionPanel(values);
      return;
    }

    // Enforce max 1 submission per 30 seconds per browser
    const now = Date.now();
    let lastAt = 0;
    try {
      lastAt = Number(localStorage.getItem(COOLDOWN_KEY) || '0');
    } catch (err) { /* ignore storage errors */ }
    if (lastAt && now - lastAt < COOLDOWN_MS) {
      const waitSec = Math.max(1, Math.ceil((COOLDOWN_MS - (now - lastAt)) / 1000));
      if (rateEl) rateEl.textContent = `Please wait ${waitSec} second${waitSec === 1 ? '' : 's'} before submitting another enquiry.`;
      return;
    }

    try {
      localStorage.setItem(COOLDOWN_KEY, String(now));
    } catch (err) { /* ignore storage errors */ }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (PCS.api && typeof PCS.api.submitEnquiry === 'function') {
        const cleanPhone = String(values.phone || '').trim().replace(/[\s-]/g, '');
        await Promise.race([
          PCS.api.submitEnquiry({
            name: String(values.name || '').trim(),
            mobile: cleanPhone,
            email: String(values.email || '').trim(),
            cityState: String(values.city || '').trim(),
            pinCode: String(values.pin || '').trim(),
            pcConfig: String(values.config || '').trim(),
            budget: String(values.budget || '').trim(),
            message: String(values.msg || '').trim()
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Enquiry timeout')), 6000))
        ]);
      }
    } catch (err) {
      console.warn('[enquiry] Could not save to Firestore; falling back to WhatsApp/Email options:', err);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }

    showCompletionPanel(values);
  });

  $('#req-edit').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    $('#f-name').focus();
  });
})(window.PCS = window.PCS || {});
