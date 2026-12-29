(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  let mapController = null;
  let watchId = null;

  const navState = {
    originMode: 'location', // 'location' | 'gps' | 'map-point'
    originLocationId: 'loc-main-gate',
    originCustomCoords: null, // { lat, lng, nodeId, label }
    destLocationId: '',
    preferAccessible: false,
    routes: [],
    selectedRouteIndex: 0,
    isNavigating: false,
    consecutiveDeviations: 0,
    statusBanner: null // { type, text }
  };

  function readQueryParams(store) {
    const params = new URLSearchParams(global.location.search);
    const dest = params.get('dest');
    const origin = params.get('origin');
    if (dest && store.locationMap.has(dest)) {
      navState.destLocationId = dest;
    } else if (!navState.destLocationId) {
      navState.destLocationId = 'loc-fas-lh1';
    }
    if (origin && store.locationMap.has(origin)) {
      navState.originMode = 'location';
      navState.originLocationId = origin;
    }
  }

  function resolveOrigin(store) {
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    if ((navState.originMode === 'gps' || navState.originMode === 'map-point') && navState.originCustomCoords) {
      return navState.originCustomCoords;
    }
    const loc = store.locationMap.get(navState.originLocationId);
    if (!loc) return null;
    return {
      lat: loc.lat,
      lng: loc.lng,
      nodeId: loc.routeNodeId,
      label: pick(loc.name)
    };
  }

  function calculateAndRender(store) {
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const origin = resolveOrigin(store);
    const dest = store.locationMap.get(navState.destLocationId);

    if (!origin || !dest) {
      navState.routes = [];
      renderSidebarResults(store);
      return;
    }

    const result = RUSL.routing.findRoutes(store, origin.nodeId, dest.routeNodeId, {
      speed: RUSL.storage.getWalkingSpeed(),
      preferAccessible: navState.preferAccessible,
      originLabel: origin.label,
      destLabel: pick(dest.name)
    });

    navState.samePoint = Boolean(result.samePoint);
    navState.routes = result.routes || [];
    navState.selectedRouteIndex = 0;

    renderSidebarResults(store);
    if (mapController) {
      mapController.drawRoutes(navState.routes, navState.selectedRouteIndex);
    }
  }

  function handleGpsUpdate(store, lat, lng, accuracyMeters) {
    const t = (k, p) => RUSL.i18n.t(k, p);
    const cfg = store.config.navigation;
    const dest = store.locationMap.get(navState.destLocationId);

    if (mapController) {
      mapController.setUserPosition(lat, lng, accuracyMeters, false);
    }

    // Communicate GPS precision limits clearly (FR-040)
    if (accuracyMeters && accuracyMeters > cfg.maxAcceptableGpsAccuracyMeters) {
      navState.statusBanner = {
        type: 'warning',
        text: t('navPage.gpsAccuracyWarning', { accuracy: Math.round(accuracyMeters) })
      };
      renderStatusBanner();
      return;
    }

    // Check arrival near destination outdoor entrance
    if (dest) {
      const distToDest = RUSL.routing.haversineMeters(lat, lng, dest.lat, dest.lng);
      if (distToDest <= cfg.arrivalRadiusMeters) {
        navState.statusBanner = {
          type: 'success',
          text: t('navPage.arrivedBanner', { destination: RUSL.i18n.pick(dest.name) })
        };
        stopLiveNavigation(false);
        renderStatusBanner();
        return;
      }
    }

    // Check deviation from active route (FR-039, UC-05, AC-009)
    const activeRoute = navState.routes[navState.selectedRouteIndex];
    if (!activeRoute) return;

    const devMeters = RUSL.routing.distanceToRouteMeters(lat, lng, activeRoute.coords);
    if (devMeters > cfg.rerouteDeviationMeters) {
      navState.consecutiveDeviations += 1;
      if (navState.consecutiveDeviations >= cfg.rerouteMinConsecutiveReadings) {
        navState.consecutiveDeviations = 0;
        const nearest = RUSL.routing.findNearestNode(lat, lng, store.routeNodes);
        if (nearest.node && nearest.distanceMeters < 450 && dest) {
          navState.originMode = 'gps';
          navState.originCustomCoords = {
            lat,
            lng,
            nodeId: nearest.node.id,
            label: `${t('map.legendUser')} (${nearest.node.label})`
          };
          const recalculated = RUSL.routing.findRoutes(store, nearest.node.id, dest.routeNodeId, {
            speed: RUSL.storage.getWalkingSpeed(),
            preferAccessible: navState.preferAccessible,
            originLabel: navState.originCustomCoords.label,
            destLabel: RUSL.i18n.pick(dest.name)
          });
          if (recalculated.routes && recalculated.routes.length > 0) {
            navState.routes = recalculated.routes;
            navState.selectedRouteIndex = 0;
            navState.statusBanner = {
              type: 'warning',
              text: t('navPage.reroutedBanner', { distance: Math.round(devMeters) })
            };
            renderSidebarResults(store);
            if (mapController) mapController.drawRoutes(navState.routes, 0);
            return;
          }
        }
        // Fallback when valid replacement route is unavailable (UC-05 alternate flow)
        navState.statusBanner = {
          type: 'danger',
          text: t('navPage.rerouteUnavailable')
        };
        renderStatusBanner();
      }
    } else {
      navState.consecutiveDeviations = 0;
    }
  }

  function startLiveNavigation(store) {
    const t = (k) => RUSL.i18n.t(k);
    navState.isNavigating = true;
    navState.consecutiveDeviations = 0;

    if (navigator.geolocation) {
      navState.statusBanner = { type: 'info', text: t('navPage.liveTrackingOn') };
      watchId = navigator.geolocation.watchPosition(
        (pos) => handleGpsUpdate(store, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        () => {
          navState.statusBanner = { type: 'warning', text: t('navPage.liveTrackingManual') };
          renderStatusBanner();
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
      );
    } else {
      navState.statusBanner = { type: 'warning', text: t('navPage.liveTrackingManual') };
    }
    renderSidebarResults(store);
  }

  function stopLiveNavigation(clearBanner) {
    navState.isNavigating = false;
    if (watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    if (clearBanner) navState.statusBanner = null;
    if (RUSL.store) renderSidebarResults(RUSL.store);
  }

  function renderStatusBanner() {
    const el = document.getElementById('nav-status-banner');
    if (!el) return;
    if (!navState.statusBanner) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `<div class="notice-box ${navState.statusBanner.type}" role="status" aria-live="polite"><span>●</span><span>${navState.statusBanner.text}</span></div>`;
  }

  function renderSidebarResults(store) {
    const t = (k, p) => RUSL.i18n.t(k, p);
    const resultsEl = document.getElementById('nav-results-root');
    if (!resultsEl) return;

    renderStatusBanner();

    if (navState.samePoint) {
      resultsEl.innerHTML = `<div class="notice-box info">${t('navPage.samePoints')}</div>`;
      return;
    }

    if (!navState.routes.length) {
      resultsEl.innerHTML = `
        <div class="notice-box">
          <div>
            <strong>${t('navPage.noRouteTitle')}</strong>
            <div style="font-size:0.86rem;margin-top:4px;">${t('navPage.noRouteDesc')}</div>
          </div>
        </div>
      `;
      return;
    }

    const tagLabel = (route) => {
      if (route.tag === 'accessible') return t('navPage.routeAccessible');
      if (route.tag === 'alternative') return t('navPage.routeAlternative');
      return t('navPage.routeShortest');
    };

    const accBadge = (route) => {
      if (route.accessibilitySummary === 'verifiedAccessible') {
        return `<span class="badge badge-verified">♿ ${t('accessibility.verifiedAccessible')}</span>`;
      }
      if (route.accessibilitySummary === 'hasStairs') {
        return `<span class="badge badge-warning">🪜 ${t('accessibility.hasStairs')}</span>`;
      }
      return `<span class="badge badge-neutral">? ${t('accessibility.unknown')}</span>`;
    };

    const activeRoute = navState.routes[navState.selectedRouteIndex] || navState.routes[0];
    const nextStep = activeRoute.steps[1] || activeRoute.steps[0];

    resultsEl.innerHTML = `
      <div>
        <h3 style="margin-bottom:10px;">${t('navPage.routesHeading')}</h3>
        <div class="route-options-list">
          ${navState.routes
            .map(
              (r, idx) => `
              <button type="button" class="route-option-card ${idx === navState.selectedRouteIndex ? 'selected' : ''}" data-select-route="${idx}" aria-pressed="${idx === navState.selectedRouteIndex}">
                <div class="route-option-top">
                  <strong>${tagLabel(r)}</strong>
                  <span class="route-option-stats">${r.estMinutes} ${t('navPage.minutes')} • ${r.distanceMeters} ${t('navPage.meters')}</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">${accBadge(r)}</div>
              </button>
            `
            )
            .join('')}
        </div>
      </div>

      <div style="display:flex;gap:8px;">
        ${
          navState.isNavigating
            ? `<button type="button" class="btn btn-secondary" id="nav-stop-btn" style="flex:1;">■ ${t('navPage.stopActive')}</button>`
            : `<button type="button" class="btn btn-primary" id="nav-start-btn" style="flex:1;">▶ ${t('navPage.startActive')}</button>`
        }
      </div>

      <div class="next-step-banner">
        <div class="label">${t('navPage.nextTurn')}${nextStep && nextStep.distance ? ` • ${nextStep.distance} ${t('navPage.meters')}` : ''}</div>
        <div class="instruction">${nextStep ? nextStep.text : ''}</div>
      </div>

      <div>
        <h3 style="margin-bottom:10px;">${t('navPage.stepsHeading')}</h3>
        <ol class="steps-list">
          ${activeRoute.steps
            .map(
              (s, idx) => `
              <li class="step-item ${idx === 1 ? 'active' : ''}">
                <span class="step-icon" aria-hidden="true">${s.icon}</span>
                <div>
                  <div>${s.text}</div>
                  ${
                    s.segment
                      ? `<div class="step-meta">
                          ${s.distance} m • ${s.surface}
                          ${s.hasStairs ? ' • ' + t('accessibility.hasStairs') : ''}
                          ${!s.accessibilityVerified ? ' • ' + t('accessibility.unknown') : s.hasRamp ? ' • Ramp verified' : ''}
                        </div>`
                      : ''
                  }
                </div>
              </li>
            `
            )
            .join('')}
        </ol>
      </div>

      <div class="notice-box" style="font-size:0.82rem;">
        <span>ℹ</span>
        <span>${t('navPage.outdoorLimitNote')}</span>
      </div>

      <details class="simulator-details">
        <summary>🧪 ${t('navPage.simulatorTitle')}</summary>
        <p style="margin:8px 0 10px;font-size:0.82rem;">${t('navPage.simulatorDesc')}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="sim-deviation-btn">${t('navPage.simulateDeviation')}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="sim-arrival-btn">${t('navPage.simulateArrival')}</button>
        </div>
      </details>
    `;

    resultsEl.querySelectorAll('[data-select-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navState.selectedRouteIndex = Number(btn.getAttribute('data-select-route'));
        renderSidebarResults(store);
        if (mapController) mapController.drawRoutes(navState.routes, navState.selectedRouteIndex);
      });
    });

    const startBtn = document.getElementById('nav-start-btn');
    if (startBtn) startBtn.addEventListener('click', () => startLiveNavigation(store));

    const stopBtn = document.getElementById('nav-stop-btn');
    if (stopBtn) stopBtn.addEventListener('click', () => stopLiveNavigation(true));

    // Built-in GPS Deviation & Arrival Simulator (verifies AC-009 on any desktop/mobile browser)
    const simDevBtn = document.getElementById('sim-deviation-btn');
    if (simDevBtn) {
      simDevBtn.addEventListener('click', () => {
        // Pick a valid campus node far off the current route (e.g., Medical Centre or FSSH)
        const currentIds = new Set(activeRoute.nodeIds);
        const offNode =
          store.routeNodes.find((n) => !currentIds.has(n.id) && n.verificationStatus === 'verified') ||
          store.routeNodes[0];
        if (!offNode) return;
        navState.isNavigating = true;
        // Fire required consecutive readings to trigger automatic reroute
        const readings = (store.config.navigation && store.config.navigation.rerouteMinConsecutiveReadings) || 2;
        for (let i = 0; i < readings; i++) {
          handleGpsUpdate(store, offNode.lat, offNode.lng, 8);
        }
      });
    }

    const simArrBtn = document.getElementById('sim-arrival-btn');
    if (simArrBtn) {
      simArrBtn.addEventListener('click', () => {
        const dest = store.locationMap.get(navState.destLocationId);
        if (dest) handleGpsUpdate(store, dest.lat, dest.lng, 5);
      });
    }
  }

  function renderNavControls(store) {
    const t = (k) => RUSL.i18n.t(k);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const controlsEl = document.getElementById('nav-controls-root');
    if (!controlsEl) return;

    const currentSpeed = RUSL.storage.getWalkingSpeed();
    const speeds = store.config.navigation.walkingSpeedsMps;

    const locationOptions = (selectedId) =>
      store.locations
        .map((loc) => {
          const extra = loc.faculty ? ` (${loc.faculty})` : loc.buildingNumber ? ` (${loc.buildingNumber})` : '';
          return `<option value="${loc.id}" ${loc.id === selectedId ? 'selected' : ''}>#${loc.mapRef} ${pick(loc.name)}${extra}</option>`;
        })
        .join('');

    const customOriginLabel =
      (navState.originMode === 'gps' || navState.originMode === 'map-point') && navState.originCustomCoords
        ? `<option value="__custom__" selected>◎ ${navState.originCustomCoords.label}</option>`
        : '';

    controlsEl.innerHTML = `
      <div class="nav-field">
        <label for="nav-origin-select">${t('navPage.origin')}</label>
        <select id="nav-origin-select" class="select-input">
          ${customOriginLabel}
          ${locationOptions(navState.originMode === 'location' ? navState.originLocationId : '')}
        </select>
        <div class="origin-quick-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="nav-use-gps">◎ ${t('navPage.useGps')}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="nav-pick-map">📍 ${t('navPage.pickOnMap')}</button>
          <button type="button" class="btn btn-ghost btn-sm" id="nav-swap-btn" aria-label="${t('navPage.swap')}">⇅</button>
        </div>
      </div>

      <div class="nav-field">
        <label for="nav-dest-select">${t('navPage.destination')}</label>
        <select id="nav-dest-select" class="select-input">
          ${locationOptions(navState.destLocationId)}
        </select>
      </div>

      <div class="nav-field">
        <label>${t('navPage.walkingSpeed')}</label>
        <div class="speed-selector" role="group" aria-label="${t('navPage.walkingSpeed')}">
          <button type="button" class="speed-btn ${currentSpeed === 'slow' ? 'active' : ''}" data-speed="slow">
            <span>${t('navPage.speedSlow')}</span>
            <small>${speeds.slow} m/s</small>
          </button>
          <button type="button" class="speed-btn ${currentSpeed === 'normal' ? 'active' : ''}" data-speed="normal">
            <span>${t('navPage.speedNormal')}</span>
            <small>${speeds.normal} m/s</small>
          </button>
          <button type="button" class="speed-btn ${currentSpeed === 'fast' ? 'active' : ''}" data-speed="fast">
            <span>${t('navPage.speedFast')}</span>
            <small>${speeds.fast} m/s</small>
          </button>
        </div>
      </div>

      <label class="checkbox-label" style="padding:0;">
        <input type="checkbox" id="nav-accessible-check" ${navState.preferAccessible ? 'checked' : ''} />
        <span>♿ ${t('accessibility.preferAccessible')}</span>
      </label>
    `;

    document.getElementById('nav-origin-select').addEventListener('change', (e) => {
      if (e.target.value !== '__custom__') {
        navState.originMode = 'location';
        navState.originLocationId = e.target.value;
        navState.originCustomCoords = null;
        calculateAndRender(store);
      }
    });

    document.getElementById('nav-dest-select').addEventListener('change', (e) => {
      navState.destLocationId = e.target.value;
      calculateAndRender(store);
    });

    document.getElementById('nav-swap-btn').addEventListener('click', () => {
      if (navState.originMode === 'location' && navState.destLocationId) {
        const tmp = navState.originLocationId;
        navState.originLocationId = navState.destLocationId;
        navState.destLocationId = tmp;
        renderNavControls(store);
        calculateAndRender(store);
      }
    });

    document.getElementById('nav-use-gps').addEventListener('click', () => {
      if (!mapController) return;
      mapController.requestUserLocation((res) => {
        if (!res.ok) {
          navState.statusBanner = { type: 'warning', text: RUSL.i18n.t(res.reason) };
          renderStatusBanner();
          return;
        }
        const nearest = RUSL.routing.findNearestNode(res.lat, res.lng, store.routeNodes);
        navState.originMode = 'gps';
        navState.originCustomCoords = {
          lat: res.lat,
          lng: res.lng,
          nodeId: nearest.node.id,
          label: `${RUSL.i18n.t('map.legendUser')} (near ${nearest.node.label})`
        };
        navState.statusBanner = {
          type: 'info',
          text: RUSL.i18n.t('map.gpsSuccess', { accuracy: Math.round(res.accuracy) })
        };
        renderNavControls(store);
        calculateAndRender(store);
      });
    });

    document.getElementById('nav-pick-map').addEventListener('click', () => {
      if (mapController) {
        mapController.setPickMode(true);
        navState.statusBanner = { type: 'info', text: RUSL.i18n.t('navPage.pickOnMapHint') };
        renderStatusBanner();
      }
    });

    controlsEl.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        RUSL.storage.setWalkingSpeed(btn.getAttribute('data-speed'));
        renderNavControls(store);
        calculateAndRender(store);
      });
    });

    document.getElementById('nav-accessible-check').addEventListener('change', (e) => {
      navState.preferAccessible = e.target.checked;
      calculateAndRender(store);
    });
  }

  function renderNavigatePage(store) {
    readQueryParams(store);
    const mapRoot = document.getElementById('nav-map-root');
    if (mapRoot) {
      mapController = RUSL.map.create(mapRoot, store, {
        allowOriginalToggle: true,
        allowGps: true,
        onMapPick: (lat, lng) => {
          const nearest = RUSL.routing.findNearestNode(lat, lng, store.routeNodes);
          navState.originMode = 'map-point';
          navState.originCustomCoords = {
            lat,
            lng,
            nodeId: nearest.node.id,
            label: `Map Point (near ${nearest.node.label})`
          };
          navState.statusBanner = null;
          renderNavControls(store);
          calculateAndRender(store);
        }
      });
    }
    renderNavControls(store);
    calculateAndRender(store);
  }

  document.addEventListener('DOMContentLoaded', () => {
    RUSL.ui.bootstrapPage('navigate', (store) => {
      renderNavigatePage(store);
    });
  });
})(window);
