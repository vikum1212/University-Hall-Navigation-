(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  let modalEl = null;

  function buildShareUrl(loc, store) {
    // Use generated static Open Graph share page when deployed over HTTP/HTTPS (FR-058, FR-059)
    const origin = global.location.origin;
    const base = RUSL.data.getBasePath();
    if (origin && origin !== 'null' && /^https?:/i.test(origin)) {
      const resolved = new URL(`${base}pages/share/${encodeURIComponent(loc.id)}.html`, global.location.href);
      return resolved.href;
    }
    const configuredBase = (store.config && store.config.baseUrl) || 'https://ict2024130-ux.github.io/University-Hall-Navigation-/';
    return `${configuredBase.replace(/\/?$/, '/')}pages/share/${encodeURIComponent(loc.id)}.html`;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.className = 'modal-backdrop';
    modalEl.hidden = true;
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-labelledby', 'share-modal-heading');
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl && !modalEl.hidden) close();
    });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function close() {
    if (modalEl) modalEl.hidden = true;
  }

  function open(locationId) {
    const store = RUSL.store;
    if (!store) return;
    const loc = store.locationMap.get(locationId);
    if (!loc) return;

    const modal = ensureModal();
    const t = (k, p) => RUSL.i18n.t(k, p);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const cat = store.categoryMap.get(loc.category);

    const locName = pick(loc.name);
    const catName = cat ? pick(cat.name) : '';
    const metaParts = [];
    if (loc.faculty) metaParts.push(loc.faculty);
    if (loc.buildingNumber) metaParts.push(`${t('card.building')} ${loc.buildingNumber}`);
    metaParts.push(`${t('card.mapRef')} #${loc.mapRef}`);
    const metaText = metaParts.join(' • ');

    const shareUrl = buildShareUrl(loc, store);
    const detailsHref = `${RUSL.data.getBasePath()}pages/location.html?id=${encodeURIComponent(loc.id)}`;
    const imageSrc = RUSL.data.resolveAsset(loc.images && loc.images[0]);

    const waMessage = t('share.whatsappMessage', {
      name: locName,
      meta: metaText ? ` (${metaText})` : '',
      url: shareUrl
    });
    const whatsappHref = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

    // Horizontal Share Preview Card (FR-055, FR-056, FR-057):
    // Details & clickable direct link on LEFT, 160x120 image on TOP-RIGHT
    modal.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h2 id="share-modal-heading" style="margin:0;font-size:1.18rem;">${t('share.modalTitle')}</h2>
          <button type="button" class="icon-btn" data-share-close aria-label="${t('share.close')}">✕</button>
        </div>
        <div class="modal-body">
          <div class="share-preview-card">
            <div class="share-preview-details">
              <div class="badge badge-neutral" style="align-self:flex-start;">${catName}</div>
              <h3 class="share-preview-title">${locName}</h3>
              <div class="share-preview-meta">${metaText}</div>
              <div class="share-preview-campus">${t('brand.university')} — ${t('brand.campus')}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">${t('share.directLinkLabel')}</div>
              <a class="share-preview-link" href="${detailsHref}" target="_blank" rel="noopener">${shareUrl}</a>
            </div>
            <div class="share-preview-thumb">
              <img src="${imageSrc}" alt="${locName}" width="160" height="120" onerror="this.src='${RUSL.data.resolveAsset('assets/images/placeholder.svg')}'" />
            </div>
          </div>
          <div class="share-actions">
            <a class="btn btn-whatsapp" href="${whatsappHref}" target="_blank" rel="noopener">
              WhatsApp — ${t('share.whatsapp')}
            </a>
            <button type="button" class="btn btn-primary" data-share-copy>
              ⧉ ${t('share.copyLink')}
            </button>
          </div>
        </div>
      </div>
    `;

    modal.querySelector('[data-share-close]').addEventListener('click', close);
    const copyBtn = modal.querySelector('[data-share-copy]');
    copyBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
        } else {
          const tmp = document.createElement('textarea');
          tmp.value = shareUrl;
          document.body.appendChild(tmp);
          tmp.select();
          document.execCommand('copy');
          tmp.remove();
        }
        copyBtn.textContent = `✓ ${t('share.copied')}`;
        setTimeout(() => {
          copyBtn.textContent = `⧉ ${t('share.copyLink')}`;
        }, 2200);
      } catch (_err) {
        copyBtn.textContent = shareUrl;
      }
    });

    modal.hidden = false;
    modal.querySelector('[data-share-close]').focus();
  }

  RUSL.share = { open, close, buildShareUrl };
})(window);
