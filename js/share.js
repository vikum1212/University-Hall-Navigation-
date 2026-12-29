(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  let modalEl = null;

  function buildShareUrl(loc, store) {
    const origin = global.location.origin;
    const base = RUSL.data.getBasePath();
    if (origin && origin !== 'null' && /^https?:/i.test(origin)) {
      const resolved = new URL(`${base}pages/share/${encodeURIComponent(loc.id)}.html`, global.location.href);
      return resolved.href;
    }
    const configuredBase = (store.config && store.config.baseUrl) || 'https://ict2024130-ux.github.io/University-Hall-Navigation-/';
    return `${configuredBase.replace(/\/?$/, '/')}pages/share/${encodeURIComponent(loc.id)}.html`;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let drawn = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        drawn += 1;
        if (drawn === maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return y + lineHeight;
        }
        ctx.fillText(line, x, y);
        line = words[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  }

  function drawCoverImage(ctx, img, dx, dy, dw, dh) {
    const iw = img.naturalWidth || img.width || dw;
    const ih = img.naturalHeight || img.height || dh;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  // Generate crisp 1200x630 PNG Share Card:
  // Left 50% (600px) = Branded details + site link; Right 50% (600px) = Location image
  async function generateShareCardBlob(loc, store, shareUrl) {
    const W = 1200;
    const H = 630;
    const HALF = W / 2;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const t = (k) => RUSL.i18n.t(k);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const cat = store.categoryMap.get(loc.category);

    const locName = pick(loc.name);
    const catName = cat ? pick(cat.name) : '';
    const imgSrc = RUSL.data.resolveAsset(loc.images && loc.images[0]);
    const crestSrc = RUSL.data.resolveAsset('assets/images/rusl-crest.png');

    const [locImg, crestImg] = await Promise.all([loadImage(imgSrc), loadImage(crestSrc)]);

    // 1. Left Half Background (Warm Ivory)
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, HALF, H);

    // Top Official RUSL Maroon & Gold Accent Band (Left Half)
    ctx.fillStyle = '#800000';
    ctx.fillRect(0, 0, HALF, 16);
    ctx.fillStyle = '#F8C810';
    ctx.fillRect(0, 16, HALF, 5);

    // Brand Header (Crest + University Name)
    if (crestImg) {
      ctx.drawImage(crestImg, 36, 40, 44, 56);
    }
    ctx.fillStyle = '#800000';
    ctx.font = '700 21px Georgia, serif';
    ctx.fillText(t('brand.university'), 94, 64);
    ctx.fillStyle = '#6E4B00';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${t('brand.app')} • ${t('brand.campus')}`, 94, 88);

    // Divider line
    ctx.strokeStyle = '#E6DDD0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(36, 114);
    ctx.lineTo(HALF - 36, 114);
    ctx.stroke();

    // Category & Building Pills
    let pillX = 36;
    const drawPill = (label, bg, fg) => {
      ctx.font = '700 15px system-ui, -apple-system, sans-serif';
      const w = ctx.measureText(label).width + 24;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(pillX, 134, w, 32, 16);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.fillText(label, pillX + 12, 155);
      pillX += w + 10;
    };
    drawPill(`#${loc.mapRef}`, '#800000', '#FFFFFF');
    if (loc.buildingNumber) {
      drawPill(`${t('card.building')} ${loc.buildingNumber}`, '#FFF5C2', '#6E4B00');
    }
    if (catName && pillX < HALF - 160) {
      drawPill(catName.length > 22 ? catName.slice(0, 21) + '…' : catName, '#EFE8DD', '#4E413B');
    }

    // Location Title
    ctx.fillStyle = '#211815';
    ctx.font = '800 34px system-ui, -apple-system, sans-serif';
    let nextY = wrapCanvasText(ctx, locName, 36, 212, HALF - 72, 42, 3);

    // Faculty (if applicable)
    if (loc.faculty) {
      ctx.fillStyle = '#800000';
      ctx.font = '700 20px system-ui, -apple-system, sans-serif';
      nextY = wrapCanvasText(ctx, loc.faculty, 36, nextY + 6, HALF - 72, 26, 2);
    }

    // Entrance & Hours Info
    ctx.fillStyle = '#4E413B';
    ctx.font = '500 17px system-ui, -apple-system, sans-serif';
    if (loc.entranceDetails) {
      nextY = wrapCanvasText(ctx, `Entrance: ${loc.entranceDetails}`, 36, nextY + 14, HALF - 72, 24, 2);
    }
    const hoursText = loc.openingHours || t('details.hoursUnavailable');
    wrapCanvasText(ctx, `Hours: ${hoursText}`, 36, nextY + 6, HALF - 72, 24, 2);

    // Bottom Direct Website Box (Left Half)
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CCBFA9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(36, H - 118, HALF - 72, 86, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#695B54';
    ctx.font = '700 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('VISIT CAMPUS NAVIGATION SITE', 52, H - 90);

    ctx.fillStyle = '#800000';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    wrapCanvasText(ctx, shareUrl, 52, H - 64, HALF - 104, 21, 2);

    // 2. Right Half (Exact 50% of card = Full-bleed Location Image)
    ctx.save();
    ctx.beginPath();
    ctx.rect(HALF, 0, HALF, H);
    ctx.clip();
    if (locImg) {
      drawCoverImage(ctx, locImg, HALF, 0, HALF, H);
    } else {
      ctx.fillStyle = '#800000';
      ctx.fillRect(HALF, 0, HALF, H);
    }
    ctx.restore();

    // Subtle vertical divider between details half and photo half
    ctx.fillStyle = '#F8C810';
    ctx.fillRect(HALF - 2, 0, 4, H);

    // Map Ref Badge on Top-Right of Photo Half
    const badgeText = `${t('card.mapRef')} #${loc.mapRef}`;
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    const bw = ctx.measureText(badgeText).width + 30;
    ctx.fillStyle = '#800000';
    ctx.strokeStyle = '#F8C810';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W - bw - 24, 24, bw, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.fillText(badgeText, W - bw - 9, 50);

    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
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
    const crestSrc = RUSL.data.resolveAsset('assets/images/rusl-crest.png');
    const fallbackImg = RUSL.data.resolveAsset('assets/images/placeholder.svg');

    const waMessage = t('share.whatsappMessage', {
      name: locName,
      meta: metaText ? ` (${metaText})` : '',
      url: shareUrl
    });
    const whatsappHref = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

    // 50/50 Split Location Share Card:
    // Left Half (50%): Brand header, details, entrance, hours, clickable direct website link
    // Right Half (50%): Full-bleed location image + Map Ref badge
    modal.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h2 id="share-modal-heading" style="margin:0;font-size:1.18rem;">${t('share.modalTitle')}</h2>
          <button type="button" class="icon-btn" data-share-close aria-label="${t('share.close')}">✕</button>
        </div>
        <div class="modal-body">
          <div class="share-preview-card">
            <div class="share-preview-details">
              <div class="share-preview-brand">
                <img src="${crestSrc}" alt="RUSL Crest" />
                <div class="share-preview-campus">
                  ${t('brand.university')}<br/>
                  <span style="font-weight:600;color:var(--text-muted);">${t('brand.campus')}</span>
                </div>
              </div>

              <div class="share-preview-meta">
                <span class="badge badge-neutral">${catName}</span>
                ${loc.buildingNumber ? `<span class="badge badge-brand">${t('card.building')} ${loc.buildingNumber}</span>` : ''}
              </div>

              <h3 class="share-preview-title">${locName}</h3>
              ${loc.faculty ? `<div class="share-preview-faculty">${loc.faculty}</div>` : ''}

              <div class="share-preview-info">
                ${loc.entranceDetails ? `<div><strong>${t('details.entrance')}:</strong> ${loc.entranceDetails}</div>` : ''}
                <div><strong>${t('details.openingHours')}:</strong> ${loc.openingHours || t('details.hoursUnavailable')}</div>
              </div>

              <div class="share-preview-site-box">
                <div class="share-preview-site-label">${t('share.directLinkLabel')}</div>
                <a class="share-preview-link" href="${detailsHref}" target="_blank" rel="noopener">${shareUrl}</a>
              </div>
            </div>

            <div class="share-preview-media">
              <img src="${imageSrc}" alt="${locName}" onerror="this.onerror=null;this.src='${fallbackImg}';" />
              <span class="share-preview-media-badge">${t('card.mapRef')} #${loc.mapRef}</span>
            </div>
          </div>

          <div class="share-actions">
            <a class="btn btn-whatsapp" href="${whatsappHref}" target="_blank" rel="noopener">
              WhatsApp — ${t('share.whatsapp')}
            </a>
            <button type="button" class="btn btn-primary" data-share-download>
              ⬇ ${t('share.downloadCard')}
            </button>
            <button type="button" class="btn btn-secondary" data-share-copy>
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

    const downloadBtn = modal.querySelector('[data-share-download]');
    downloadBtn.addEventListener('click', async () => {
      const origLabel = downloadBtn.textContent;
      downloadBtn.disabled = true;
      downloadBtn.textContent = `⏳ ${t('share.generatingCard')}`;
      try {
        const blob = await generateShareCardBlob(loc, store, shareUrl);
        if (!blob) throw new Error('Could not generate share card');
        const fileName = `${loc.id}-rusl-card.png`;
        const file = new File([blob], fileName, { type: 'image/png' });

        // Use native mobile share sheet with the 50/50 card PNG + URL when supported
        if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
          await navigator.share({
            files: [file],
            title: `${locName} — ${t('brand.university')}`,
            text: waMessage,
            url: shareUrl
          });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
        downloadBtn.textContent = `✓ ${t('share.cardReady')}`;
      } catch (_err) {
        downloadBtn.textContent = origLabel;
      } finally {
        downloadBtn.disabled = false;
        setTimeout(() => {
          downloadBtn.textContent = origLabel;
        }, 2400);
      }
    });

    modal.hidden = false;
    modal.querySelector('[data-share-close]').focus();
  }

  RUSL.share = { open, close, buildShareUrl, generateShareCardBlob };
})(window);
