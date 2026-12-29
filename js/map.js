(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  function createCampusPinIcon(mapRef, color, isHighlighted) {
    const scale = isHighlighted ? 'transform: rotate(-45deg) scale(1.2);' : '';
    return global.L.divIcon({
      className: 'campus-marker-wrapper',
      html: `<div class="campus-marker-pin" style="background:${color || '#800000'};${scale}"><span>${mapRef}</span></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 28],
      popupAnchor: [0, -26]
    });
  }

  function createUserGpsIcon() {
    return global.L.divIcon({
      className: 'user-gps-wrapper',
      html: '<div class="user-gps-marker" title="Your GPS Position"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
  }

  class CampusMapController {
    constructor(containerEl, store, options) {
      this.container = containerEl;
      this.store = store;
      this.options = options || {};
      this.mode = 'modern'; // 'modern' | 'original'
      this.leafletMap = null;
      this.markerLayer = null;
      this.routeLayer = null;
      this.userLayer = null;
      this.customOriginMarker = null;
      this.markersById = new Map();
      this.pickMode = false;
      this.tileErrors = 0;
      this.originalZoom = 1;
      this.originalPan = { x: 0, y: 0 };
      this._buildShell();
      this._initLeaflet();
      this._initOriginalViewer();
      this.renderMarkers();
    }

    _t(key, params) {
      return RUSL.i18n ? RUSL.i18n.t(key, params) : key;
    }

    _pick(obj, fb) {
      return RUSL.i18n ? RUSL.i18n.pick(obj, fb) : (obj && obj.en) || fb || '';
    }

    _buildShell() {
      const showToggle = this.options.allowOriginalToggle !== false;
      const showGps = this.options.allowGps !== false;
      const showToolbar = this.options.showToolbar !== false;

      this.container.innerHTML = `
        <div class="map-shell">
          ${showToolbar ? `
          <div class="map-toolbar">
            ${showToggle ? `
            <div class="segmented-control" role="tablist" aria-label="Map view mode">
              <button type="button" class="segmented-btn active" data-map-mode="modern" role="tab" aria-selected="true">${this._t('map.modernView')}</button>
              <button type="button" class="segmented-btn" data-map-mode="original" role="tab" aria-selected="false">${this._t('map.originalView')}</button>
            </div>` : '<div></div>'}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-map-action="overview">${this._t('map.campusOverview')}</button>
              ${showGps ? `<button type="button" class="btn btn-primary btn-sm" data-map-action="locate">◎ ${this._t('map.locateMe')}</button>` : ''}
            </div>
          </div>` : ''}
          <div class="map-viewport">
            <div class="map-canvas" data-modern-canvas></div>
            <div class="original-map-viewer" data-original-viewer hidden>
              <div class="original-map-controls">
                <button type="button" class="icon-btn" data-orig-zoom="in" aria-label="${this._t('map.zoomIn')}">+</button>
                <button type="button" class="icon-btn" data-orig-zoom="out" aria-label="${this._t('map.zoomOut')}">−</button>
                <button type="button" class="icon-btn" data-orig-zoom="reset" aria-label="${this._t('map.resetView')}">↺</button>
              </div>
              <div class="original-map-stage" data-orig-stage>
                <div class="original-map-canvas-wrap" data-orig-wrap>
                  <img src="${RUSL.data.resolveAsset('assets/maps/official-campus-map.svg')}" alt="Official Numbered Campus Map — Rajarata University of Sri Lanka" />
                </div>
              </div>
              <div class="original-map-popup" data-orig-popup hidden></div>
            </div>
          </div>
          <div class="map-status-bar">
            <div data-map-status>${this._t('map.modernView')} • ${this.store.config.campus}</div>
            <div class="map-legend">
              <span><span class="legend-dot" style="background:#800000;"></span>${this._t('map.legendLocation')}</span>
              <span><span class="legend-dot" style="background:#2563EB;"></span>${this._t('map.legendUser')}</span>
            </div>
          </div>
        </div>
      `;

      this.modernCanvasEl = this.container.querySelector('[data-modern-canvas]');
      this.originalViewerEl = this.container.querySelector('[data-original-viewer]');
      this.statusEl = this.container.querySelector('[data-map-status]');

      this.container.querySelectorAll('[data-map-mode]').forEach((btn) => {
        btn.addEventListener('click', () => this.setMode(btn.getAttribute('data-map-mode')));
      });

      const overviewBtn = this.container.querySelector('[data-map-action="overview"]');
      if (overviewBtn) overviewBtn.addEventListener('click', () => this.fitCampusBounds());

      const locateBtn = this.container.querySelector('[data-map-action="locate"]');
      if (locateBtn) locateBtn.addEventListener('click', () => this.requestUserLocation());
    }

    _initLeaflet() {
      if (!global.L) {
        this.setStatus(this._t('map.tileFallbackNotice'));
        return;
      }
      const cfg = this.store.config.map;
      const center = this.options.center || cfg.center;
      const zoom = this.options.zoom || cfg.defaultZoom;

      this.leafletMap = global.L.map(this.modernCanvasEl, {
        center,
        zoom,
        minZoom: cfg.minZoom || 15,
        maxZoom: cfg.maxZoom || 19,
        zoomControl: true
      });

      const tiles = global.L.tileLayer(cfg.tileUrl, {
        attribution: cfg.tileAttribution,
        maxNativeZoom: cfg.tileMaxNativeZoom || 19,
        maxZoom: cfg.maxZoom || 19
      });
      tiles.on('tileerror', () => {
        this.tileErrors += 1;
        if (this.tileErrors === 3) {
          this.setStatus(this._t('map.tileFallbackNotice'));
        }
      });
      tiles.addTo(this.leafletMap);

      this.routeLayer = global.L.layerGroup().addTo(this.leafletMap);
      this.markerLayer = global.L.layerGroup().addTo(this.leafletMap);
      this.userLayer = global.L.layerGroup().addTo(this.leafletMap);

      this.leafletMap.on('click', (ev) => {
        if (this.pickMode && typeof this.options.onMapPick === 'function') {
          this.setPickMode(false);
          this.setCustomOriginMarker(ev.latlng.lat, ev.latlng.lng);
          this.options.onMapPick(ev.latlng.lat, ev.latlng.lng);
        }
      });
    }

    _initOriginalViewer() {
      const wrap = this.container.querySelector('[data-orig-wrap]');
      const stage = this.container.querySelector('[data-orig-stage]');
      const popup = this.container.querySelector('[data-orig-popup]');
      if (!wrap || !stage) return;

      const applyTransform = () => {
        stage.style.transform = `translate(${this.originalPan.x}px, ${this.originalPan.y}px) scale(${this.originalZoom})`;
      };

      this.container.querySelectorAll('[data-orig-zoom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-orig-zoom');
          if (act === 'in') this.originalZoom = Math.min(2.6, +(this.originalZoom + 0.3).toFixed(2));
          if (act === 'out') this.originalZoom = Math.max(1, +(this.originalZoom - 0.3).toFixed(2));
          if (act === 'reset') {
            this.originalZoom = 1;
            this.originalPan = { x: 0, y: 0 };
          }
          applyTransform();
        });
      });

      // Drag-to-pan on Official Campus Map
      let dragging = false;
      let startX = 0;
      let startY = 0;
      this.originalViewerEl.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a')) return;
        dragging = true;
        startX = e.clientX - this.originalPan.x;
        startY = e.clientY - this.originalPan.y;
      });
      global.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        this.originalPan.x = e.clientX - startX;
        this.originalPan.y = e.clientY - startY;
        applyTransform();
      });
      global.addEventListener('pointerup', () => {
        dragging = false;
      });

      // Render clickable official numbered reference markers on the original map
      const locs = this.options.locations || this.store.locations;
      locs.forEach((loc) => {
        const cat = this.store.categoryMap.get(loc.category);
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'original-pin';
        pin.style.left = `${loc.mapX}%`;
        pin.style.top = `${loc.mapY}%`;
        pin.style.background = (cat && cat.color) || '#800000';
        pin.textContent = loc.mapRef;
        pin.title = `#${loc.mapRef} ${this._pick(loc.name)}`;
        pin.setAttribute('aria-label', `Map Reference ${loc.mapRef}: ${this._pick(loc.name)}`);
        pin.addEventListener('click', () => {
          const base = RUSL.data.getBasePath();
          popup.hidden = false;
          popup.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
              <div>
                <div class="badge badge-ref" style="margin-bottom:6px;">#${loc.mapRef}${loc.buildingNumber ? ' • ' + loc.buildingNumber : ''}</div>
                <h3 style="margin:0 0 4px;">${this._pick(loc.name)}</h3>
                ${loc.faculty ? `<div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:8px;">${loc.faculty}</div>` : ''}
              </div>
              <button type="button" class="icon-btn" data-close-orig-popup aria-label="Close" style="min-width:34px;min-height:34px;padding:4px;">✕</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <a class="btn btn-secondary btn-sm" href="${base}pages/location.html?id=${encodeURIComponent(loc.id)}">${this._t('card.viewDetails')}</a>
              <a class="btn btn-primary btn-sm" href="${base}pages/navigate.html?dest=${encodeURIComponent(loc.id)}">${this._t('card.navigate')}</a>
            </div>
          `;
          popup.querySelector('[data-close-orig-popup]').addEventListener('click', () => {
            popup.hidden = true;
          });
        });
        wrap.appendChild(pin);
      });
    }

    setMode(mode) {
      this.mode = mode === 'original' ? 'original' : 'modern';
      this.container.querySelectorAll('[data-map-mode]').forEach((btn) => {
        const active = btn.getAttribute('data-map-mode') === this.mode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      if (this.mode === 'original') {
        this.modernCanvasEl.hidden = true;
        this.originalViewerEl.hidden = false;
        this.setStatus(this._t('map.originalNote'));
      } else {
        this.originalViewerEl.hidden = true;
        this.modernCanvasEl.hidden = false;
        if (this.leafletMap) {
          setTimeout(() => this.leafletMap.invalidateSize(), 60);
        }
        this.setStatus(`${this._t('map.modernView')} • ${this.store.config.campus}`);
      }
    }

    setStatus(msg) {
      if (this.statusEl) this.statusEl.textContent = msg;
    }

    setPickMode(enabled) {
      this.pickMode = Boolean(enabled);
      if (this.modernCanvasEl) {
        this.modernCanvasEl.style.cursor = this.pickMode ? 'crosshair' : '';
      }
      if (this.pickMode) {
        this.setMode('modern');
        this.setStatus(this._t('navPage.pickOnMapHint'));
      }
    }

    renderMarkers(filteredLocations, highlightedId) {
      if (!this.leafletMap || !this.markerLayer) return;
      this.markerLayer.clearLayers();
      this.markersById.clear();

      const locs = filteredLocations || this.options.locations || this.store.locations;
      const base = RUSL.data.getBasePath();

      locs.forEach((loc) => {
        const cat = this.store.categoryMap.get(loc.category);
        const color = (cat && cat.color) || '#800000';
        const isHi = highlightedId && loc.id === highlightedId;
        const marker = global.L.marker([loc.lat, loc.lng], {
          icon: createCampusPinIcon(loc.mapRef, color, isHi),
          title: this._pick(loc.name)
        });

        const popupHtml = `
          <div style="min-width:210px;font-family:var(--font-sans);">
            <div style="font-size:11px;font-weight:700;color:#800000;margin-bottom:3px;">
              #${loc.mapRef}${loc.buildingNumber ? ' • ' + loc.buildingNumber : ''}
            </div>
            <div style="font-size:14px;font-weight:700;color:#1A1C20;margin-bottom:4px;">
              ${this._pick(loc.name)}
            </div>
            ${loc.faculty ? `<div style="font-size:12px;color:#47505E;margin-bottom:8px;">${loc.faculty}</div>` : ''}
            <div style="display:flex;gap:6px;margin-top:8px;">
              <a href="${base}pages/location.html?id=${encodeURIComponent(loc.id)}" style="flex:1;text-align:center;padding:6px 8px;border-radius:6px;border:1px solid #C9C1B4;color:#1A1C20;font-weight:600;font-size:12px;text-decoration:none;">${this._t('card.viewDetails')}</a>
              <a href="${base}pages/navigate.html?dest=${encodeURIComponent(loc.id)}" style="flex:1;text-align:center;padding:6px 8px;border-radius:6px;background:#800000;color:#FFFFFF;font-weight:600;font-size:12px;text-decoration:none;">${this._t('card.navigate')}</a>
            </div>
          </div>
        `;
        marker.bindPopup(popupHtml);
        marker.addTo(this.markerLayer);
        this.markersById.set(loc.id, marker);
      });
    }

    fitCampusBounds() {
      if (this.mode === 'original') {
        this.originalZoom = 1;
        this.originalPan = { x: 0, y: 0 };
        const stage = this.container.querySelector('[data-orig-stage]');
        if (stage) stage.style.transform = 'translate(0px, 0px) scale(1)';
        return;
      }
      if (!this.leafletMap) return;
      const b = this.store.config.map.bounds;
      this.leafletMap.fitBounds(b, { padding: [24, 24] });
    }

    focusLocation(locId, openPopup) {
      const loc = this.store.locationMap.get(locId);
      if (!loc || !this.leafletMap) return;
      this.leafletMap.setView([loc.lat, loc.lng], 18);
      const m = this.markersById.get(locId);
      if (m && openPopup) m.openPopup();
    }

    setUserPosition(lat, lng, accuracyMeters, panToUser) {
      if (!this.leafletMap || !this.userLayer) return;
      this.userLayer.clearLayers();
      global.L.circle([lat, lng], {
        radius: Math.min(accuracyMeters || 18, 120),
        color: '#2563EB',
        fillColor: '#3B82F6',
        fillOpacity: 0.16,
        weight: 1.5
      }).addTo(this.userLayer);
      global.L.marker([lat, lng], { icon: createUserGpsIcon(), zIndexOffset: 900 }).addTo(this.userLayer);
      if (panToUser) {
        this.leafletMap.setView([lat, lng], Math.max(this.leafletMap.getZoom(), 17));
      }
    }

    setCustomOriginMarker(lat, lng) {
      if (!this.leafletMap) return;
      if (this.customOriginMarker) {
        this.leafletMap.removeLayer(this.customOriginMarker);
      }
      this.customOriginMarker = global.L.circleMarker([lat, lng], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#15803D',
        fillOpacity: 1
      }).addTo(this.leafletMap);
    }

    drawRoutes(routes, selectedIndex) {
      if (!this.leafletMap || !this.routeLayer) return;
      this.routeLayer.clearLayers();
      if (!routes || routes.length === 0) return;

      routes.forEach((route, idx) => {
        if (idx === selectedIndex) return;
        global.L.polyline(route.coords, {
          color: '#64748B',
          weight: 5,
          opacity: 0.55,
          dashArray: '8 8'
        }).addTo(this.routeLayer);
      });

      const active = routes[selectedIndex] || routes[0];
      if (active && active.coords.length >= 2) {
        global.L.polyline(active.coords, {
          color: '#FFFFFF',
          weight: 10,
          opacity: 0.85
        }).addTo(this.routeLayer);
        const line = global.L.polyline(active.coords, {
          color: '#800000',
          weight: 6,
          opacity: 0.96
        }).addTo(this.routeLayer);

        // Start & Destination badges
        const startPt = active.coords[0];
        const endPt = active.coords[active.coords.length - 1];
        global.L.circleMarker(startPt, {
          radius: 7,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#15803D',
          fillOpacity: 1
        }).addTo(this.routeLayer);
        global.L.circleMarker(endPt, {
          radius: 8,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#F8C810',
          fillOpacity: 1
        }).addTo(this.routeLayer);

        this.leafletMap.fitBounds(line.getBounds(), { padding: [46, 46] });
      }
    }

    requestUserLocation(onResult) {
      if (!navigator.geolocation) {
        this.setStatus(this._t('map.gpsUnsupported'));
        if (onResult) onResult({ ok: false, reason: 'unsupported' });
        return;
      }
      this.setMode('modern');
      this.setStatus(this._t('map.locating'));
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          this.setUserPosition(latitude, longitude, accuracy, true);
          this.setStatus(this._t('map.gpsSuccess', { accuracy: Math.round(accuracy || 15) }));
          if (onResult) onResult({ ok: true, lat: latitude, lng: longitude, accuracy: accuracy || 15 });
        },
        (err) => {
          let key = 'map.gpsUnavailable';
          if (err.code === 1) key = 'map.gpsDenied';
          else if (err.code === 3) key = 'map.gpsTimeout';
          this.setStatus(this._t(key));
          if (onResult) onResult({ ok: false, reason: key, error: err });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
      );
    }
  }

  RUSL.map = {
    create(containerEl, store, options) {
      return new CampusMapController(containerEl, store, options);
    }
  };
})(window);
