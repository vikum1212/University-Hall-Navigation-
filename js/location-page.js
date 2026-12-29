(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});
  let miniMap = null;

  function renderLocationDetails(store) {
    const root = document.getElementById('location-details-root');
    if (!root) return;

    const params = new URLSearchParams(global.location.search);
    const locId = params.get('id');
    const loc = locId ? store.locationMap.get(locId) : null;
    const t = (k, p) => RUSL.i18n.t(k, p);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const base = RUSL.data.getBasePath();

    if (!loc) {
      root.innerHTML = `
        <div class="info-panel" style="margin:36px 0;text-align:center;padding:42px 24px;">
          <h1>${t('details.notFoundTitle')}</h1>
          <p>${t('details.notFoundDesc')}</p>
          <a class="btn btn-primary" href="${base}pages/directory.html">${t('details.back')}</a>
        </div>
      `;
      return;
    }

    const cat = store.categoryMap.get(loc.category);
    const locName = pick(loc.name);
    const catName = cat ? pick(cat.name) : '';
    const desc = pick(loc.description);
    const imgSrc = RUSL.data.resolveAsset(loc.images && loc.images[0]);
    const fallbackImg = RUSL.data.resolveAsset('assets/images/placeholder.svg');
    const isFav = RUSL.storage.isFavourite(loc.id);

    document.title = `${locName} — ${t('brand.university')}`;

    const verBadge =
      loc.verificationStatus === 'verified'
        ? `<span class="badge badge-verified">✓ ${t('status.verified')}</span>`
        : `<span class="badge badge-warning">⏳ ${t('status.pending')}</span>`;

    const acc = loc.accessibility || {};
    let accBadge = `<span class="badge badge-warning">? ${t('accessibility.unknown')}</span>`;
    if (acc.status === 'verified' && acc.wheelchairAccessible) {
      accBadge = `<span class="badge badge-verified">♿ ${t('accessibility.verifiedAccessible')}</span>`;
    }

    const osmUrl = `https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lng}#map=18/${loc.lat}/${loc.lng}`;
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`;
    const nearby = RUSL.search.findNearby(loc, store.locations, 4);

    root.innerHTML = `
      <div class="details-breadcrumb">
        <a class="btn btn-ghost btn-sm" href="${base}pages/directory.html">← ${t('details.back')}</a>
      </div>

      <section class="details-hero-grid">
        <div class="details-photo-card">
          <img src="${imgSrc}" alt="${locName}" onerror="this.onerror=null;this.src='${fallbackImg}';" />
        </div>

        <div class="details-summary-card">
          <div class="details-badges">
            <span class="badge badge-ref">${t('card.mapRef')} #${loc.mapRef}</span>
            ${loc.buildingNumber ? `<span class="badge badge-brand">${t('card.building')} ${loc.buildingNumber}</span>` : ''}
            <span class="badge badge-neutral">${RUSL.ui.getCategoryGlyph(cat && cat.icon)} ${catName}</span>
            ${verBadge}
          </div>

          <h1 style="margin:0;font-size:clamp(1.45rem,2.4vw,1.95rem);">${locName}</h1>

          ${loc.faculty ? `<div style="font-size:1rem;font-weight:700;color:var(--rusl-maroon);">${loc.faculty}</div>` : ''}

          <div>${accBadge}</div>
          ${acc.notes ? `<p style="margin:0;font-size:0.86rem;color:var(--text-muted);">${acc.notes}</p>` : ''}

          <div class="details-action-row">
            <a class="btn btn-primary" href="${base}pages/navigate.html?dest=${encodeURIComponent(loc.id)}">
              ↗ ${t('details.startNavigation')}
            </a>
            <button type="button" class="btn btn-secondary" id="details-fav-btn" aria-pressed="${isFav}">
              ${isFav ? '★ ' + t('details.savedFavourite') : '☆ ' + t('details.saveFavourite')}
            </button>
            <button type="button" class="btn btn-secondary" id="details-share-btn">
              ⤴ ${t('details.shareLocation')}
            </button>
          </div>
        </div>
      </section>

      <section class="details-content-grid">
        <div>
          <div class="info-panel">
            <h2>${t('details.overview')}</h2>
            <p>${desc}</p>
            <div class="kv-list">
              <div class="kv-row">
                <span class="kv-label">${t('details.entrance')}</span>
                <span class="kv-value">${loc.entranceDetails || t('details.hoursUnavailable')}</span>
              </div>
              <div class="kv-row">
                <span class="kv-label">${t('details.openingHours')}</span>
                <span class="kv-value">${loc.openingHours || t('details.hoursUnavailable')}</span>
              </div>
              <div class="kv-row">
                <span class="kv-label">${t('card.mapRef')} / System ID</span>
                <span class="kv-value">#${loc.mapRef} &nbsp;•&nbsp; <code>${loc.id}</code></span>
              </div>
              <div class="kv-row">
                <span class="kv-label">${t('details.coordinates')}</span>
                <span class="kv-value">${loc.lat.toFixed(5)}° N, ${loc.lng.toFixed(5)}° E</span>
              </div>
            </div>
          </div>

          ${Array.isArray(loc.facilities) && loc.facilities.length ? `
          <div class="info-panel">
            <h2>${t('details.facilities')}</h2>
            <ul class="info-list">
              ${loc.facilities.map((f) => `<li>${f}</li>`).join('')}
            </ul>
          </div>` : ''}

          ${Array.isArray(loc.roomsInfo) && loc.roomsInfo.length ? `
          <div class="info-panel">
            <h2>${t('details.roomsTitle')}</h2>
            <div class="notice-box info" style="margin-bottom:14px;">
              <span>ℹ</span>
              <span>${t('details.roomsOutdoorNotice')}</span>
            </div>
            <ul class="info-list">
              ${loc.roomsInfo.map((r) => `<li>${r}</li>`).join('')}
            </ul>
          </div>` : ''}
        </div>

        <div>
          <div class="info-panel">
            <h2>${t('details.mapPosition')}</h2>
            <div id="details-mini-map" class="mini-map-container"></div>
          </div>

          <div class="info-panel">
            <h2>${t('details.externalMapsTitle')}</h2>
            <div class="notice-box warning" style="margin-bottom:14px;">
              <span>↗</span>
              <span>${t('details.externalMapsNote')}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <a class="btn btn-secondary" href="${osmUrl}" target="_blank" rel="noopener">🗺 ${t('details.openOsm')} ↗</a>
              <a class="btn btn-secondary" href="${gmapsUrl}" target="_blank" rel="noopener">📍 ${t('details.openGoogleMaps')} ↗</a>
            </div>
          </div>

          <div class="info-panel">
            <h2>${t('details.nearbyLocations')}</h2>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${nearby
                .map(
                  (item) => `
                  <a href="${base}pages/location.html?id=${encodeURIComponent(item.location.id)}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;background:var(--bg-surface-alt);border:1px solid var(--border-subtle);color:var(--text-primary);text-decoration:none;">
                    <span>
                      <strong style="display:block;font-size:0.92rem;">${pick(item.location.name)}</strong>
                      <span style="font-size:0.78rem;color:var(--text-muted);">#${item.location.mapRef}${item.location.buildingNumber ? ' • ' + item.location.buildingNumber : ''}</span>
                    </span>
                    <span class="badge badge-neutral">~${item.distance} m</span>
                  </a>
                `
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>
    `;

    // Bind favourite toggle
    const favBtn = document.getElementById('details-fav-btn');
    if (favBtn) {
      favBtn.addEventListener('click', () => {
        const added = RUSL.storage.toggleFavourite(loc.id);
        favBtn.setAttribute('aria-pressed', String(added));
        favBtn.textContent = added ? `★ ${t('details.savedFavourite')}` : `☆ ${t('details.saveFavourite')}`;
      });
    }

    // Bind share modal (FR-053 to FR-059)
    const shareBtn = document.getElementById('details-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => RUSL.share.open(loc.id));
    }

    // Initialize mini outdoor map focused on this building entrance
    const miniContainer = document.getElementById('details-mini-map');
    if (miniContainer && global.L) {
      if (miniMap) {
        miniMap.remove();
        miniMap = null;
      }
      miniMap = global.L.map(miniContainer, {
        center: [loc.lat, loc.lng],
        zoom: 18,
        scrollWheelZoom: false
      });
      global.L.tileLayer(store.config.map.tileUrl, {
        attribution: store.config.map.tileAttribution,
        maxZoom: 19
      }).addTo(miniMap);
      const pinIcon = global.L.divIcon({
        className: 'campus-marker-wrapper',
        html: `<div class="campus-marker-pin" style="background:${(cat && cat.color) || '#800000'};"><span>${loc.mapRef}</span></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 28]
      });
      global.L.marker([loc.lat, loc.lng], { icon: pinIcon })
        .addTo(miniMap)
        .bindPopup(`<strong>${locName}</strong><br/>${t('card.mapRef')} #${loc.mapRef}`)
        .openPopup();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    RUSL.ui.bootstrapPage('directory', (store) => {
      renderLocationDetails(store);
    });
  });
})(window);
