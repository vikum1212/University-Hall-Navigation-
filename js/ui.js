(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  const CATEGORY_ICONS = {
    'graduation-cap': '🎓',
    presentation: '🏛',
    flask: '🔬',
    'book-open': '📚',
    landmark: '🏢',
    home: '🏠',
    utensils: '🍽',
    'heart-pulse': '✚',
    car: '🚌',
    trophy: '⚽',
    'building-2': '🏦'
  };

  function getCategoryGlyph(iconName) {
    return CATEGORY_ICONS[iconName] || '📍';
  }

  function renderHeader(activePage) {
    const headerRoot = document.getElementById('site-header-root');
    if (!headerRoot) return;
    const base = RUSL.data.getBasePath();
    const t = (k) => RUSL.i18n.t(k);
    const lang = RUSL.storage.getLanguage();
    const theme = RUSL.storage.getTheme();

    headerRoot.innerHTML = `
      <a class="skip-link" href="#main-content">Skip to main content</a>
      <div class="offline-banner" id="offline-banner" role="status" aria-live="polite" ${navigator.onLine ? 'hidden' : ''}>
        <span>⚠</span>
        <span>${t('offline.banner')}</span>
      </div>
      <header class="site-header">
        <div class="container header-inner">
          <a class="brand-link" href="${base}index.html" aria-label="${t('brand.university')} — ${t('brand.app')}">
            <img class="brand-banner-img" src="${base}assets/images/rusl-logo-banner.png" alt="${t('brand.university')}" />
            <span class="brand-sub-pill">${t('brand.app')}</span>
          </a>

          <nav class="main-nav" id="main-nav" aria-label="Primary navigation">
            <a class="nav-link ${activePage === 'home' ? 'active' : ''}" href="${base}index.html">${t('nav.home')}</a>
            <a class="nav-link ${activePage === 'directory' ? 'active' : ''}" href="${base}pages/directory.html">${t('nav.directory')}</a>
            <a class="nav-link ${activePage === 'map' ? 'active' : ''}" href="${base}pages/map.html">${t('nav.map')}</a>
            <a class="nav-link ${activePage === 'navigate' ? 'active' : ''}" href="${base}pages/navigate.html">${t('nav.navigate')}</a>
          </nav>

          <div class="header-controls">
            <div class="lang-switcher" role="group" aria-label="${t('lang.label')}">
              <button type="button" class="lang-btn ${lang === 'en' ? 'active' : ''}" data-set-lang="en">EN</button>
              <button type="button" class="lang-btn ${lang === 'si' ? 'active' : ''}" data-set-lang="si">සිං</button>
              <button type="button" class="lang-btn ${lang === 'ta' ? 'active' : ''}" data-set-lang="ta">தமி</button>
            </div>
            <button type="button" class="icon-btn" id="theme-toggle-btn" aria-label="${t('theme.toggle')}" title="${t('theme.toggle')}">
              ${theme === 'dark' ? '☀' : '☾'}
            </button>
            <button type="button" class="icon-btn mobile-menu-btn" id="mobile-menu-btn" aria-expanded="false" aria-controls="main-nav" aria-label="Toggle menu">
              ☰
            </button>
          </div>
        </div>
      </header>
    `;

    headerRoot.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        RUSL.storage.setLanguage(btn.getAttribute('data-set-lang'));
      });
    });

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = RUSL.storage.getTheme() === 'dark' ? 'light' : 'dark';
        RUSL.storage.setTheme(next);
        themeBtn.textContent = next === 'dark' ? '☀' : '☾';
      });
    }

    const menuBtn = document.getElementById('mobile-menu-btn');
    const navEl = document.getElementById('main-nav');
    if (menuBtn && navEl) {
      menuBtn.addEventListener('click', () => {
        const open = navEl.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
    }
  }

  function renderFooter() {
    const footerRoot = document.getElementById('site-footer-root');
    if (!footerRoot) return;
    const base = RUSL.data.getBasePath();
    const t = (k) => RUSL.i18n.t(k);

    footerRoot.innerHTML = `
      <footer class="site-footer">
        <div class="container footer-grid">
          <div>
            <div class="footer-brand">
              <img src="${base}assets/images/rusl-crest.png" alt="Rajarata University of Sri Lanka Crest" width="38" height="49" style="object-fit:contain;" />
              <div>
                <div style="font-weight:700;color:var(--text-primary);">${t('brand.university')}</div>
                <div style="font-size:0.84rem;color:var(--rusl-maroon);font-weight:600;">${t('brand.app')} — ${t('brand.campus')}</div>
              </div>
            </div>
            <p style="margin-bottom:0;font-size:0.88rem;">${t('footer.tagline')}</p>
          </div>
          <div class="footer-meta">
            <div>${t('footer.privacy')}</div>
            <div>${t('footer.attribution')}</div>
          </div>
        </div>
      </footer>
    `;
  }

  function createLocationCardHtml(loc, store, options) {
    const opts = options || {};
    const t = (k) => RUSL.i18n.t(k);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const base = RUSL.data.getBasePath();
    const cat = store.categoryMap.get(loc.category);
    const catName = cat ? pick(cat.name) : '';
    const locName = pick(loc.name);
    const locDesc = pick(loc.description);
    const imgSrc = RUSL.data.resolveAsset(loc.images && loc.images[0]);
    const fallbackImg = RUSL.data.resolveAsset('assets/images/placeholder.svg');
    const isFav = RUSL.storage.isFavourite(loc.id);
    const detailHref = `${base}pages/location.html?id=${encodeURIComponent(loc.id)}`;
    const navHref = `${base}pages/navigate.html?dest=${encodeURIComponent(loc.id)}`;

    return `
      <article class="location-card" data-location-id="${loc.id}">
        <div class="location-card-media">
          <a href="${detailHref}" aria-label="${locName}">
            <img src="${imgSrc}" alt="${locName}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackImg}';" />
          </a>
          <div class="location-card-media-badges">
            <span class="badge badge-ref">${t('card.mapRef')} #${loc.mapRef}</span>
            <button type="button" class="fav-fab ${isFav ? 'active' : ''}" data-fav-toggle="${loc.id}" aria-label="${isFav ? t('card.removeFav') : t('card.saveFav')}" aria-pressed="${isFav}">
              ${isFav ? '★' : '☆'}
            </button>
          </div>
        </div>
        <div class="location-card-body">
          <div class="location-card-meta">
            <span class="badge badge-neutral">${getCategoryGlyph(cat && cat.icon)} ${catName}</span>
            ${loc.buildingNumber ? `<span class="badge badge-brand">${t('card.building')} ${loc.buildingNumber}</span>` : ''}
          </div>
          <h3 class="location-card-title">
            <a href="${detailHref}">${locName}</a>
          </h3>
          ${loc.faculty ? `<div style="font-size:0.86rem;font-weight:600;color:var(--rusl-maroon);">${loc.faculty}</div>` : ''}
          ${opts.matchedField ? `<div style="font-size:0.78rem;color:var(--text-muted);">${t('search.matchedTerm')}: <strong>${opts.matchedField}</strong></div>` : ''}
          <p class="location-card-desc">${locDesc}</p>
          <div class="location-card-actions">
            <a class="btn btn-secondary btn-sm" href="${detailHref}">${t('card.viewDetails')}</a>
            <a class="btn btn-primary btn-sm" href="${navHref}">↗ ${t('card.navigate')}</a>
            <button type="button" class="icon-btn" data-share-open="${loc.id}" aria-label="${t('details.shareLocation')}" title="${t('details.shareLocation')}" style="min-width:40px;min-height:38px;padding:6px 10px;flex:0 0 auto;">⤴</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardActions(container) {
    if (!container) return;
    container.querySelectorAll('[data-fav-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-fav-toggle');
        const added = RUSL.storage.toggleFavourite(id);
        btn.classList.toggle('active', added);
        btn.setAttribute('aria-pressed', String(added));
        btn.setAttribute('aria-label', RUSL.i18n.t(added ? 'card.removeFav' : 'card.saveFav'));
        btn.textContent = added ? '★' : '☆';
      });
    });

    container.querySelectorAll('[data-share-open]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-share-open');
        if (RUSL.share) RUSL.share.open(id);
      });
    });
  }

  function setupOfflineHandling() {
    const syncBanner = () => {
      const banner = document.getElementById('offline-banner');
      if (banner) banner.hidden = navigator.onLine;
    };
    global.addEventListener('online', syncBanner);
    global.addEventListener('offline', syncBanner);
    syncBanner();

    if ('serviceWorker' in navigator && /^https?:$/i.test(global.location.protocol)) {
      const swUrl = RUSL.data.getBasePath() + 'sw.js';
      navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' }).catch(() => {
        // Non-fatal if SW cannot register on restricted origins
      });
    }
  }

  async function bootstrapPage(activePage, onReady) {
    // Apply theme immediately to avoid flash
    RUSL.storage.setTheme(RUSL.storage.getTheme());
    const store = await RUSL.data.loadAll();

    const renderAll = () => {
      renderHeader(activePage);
      renderFooter();
      RUSL.i18n.applyToDom();
      if (typeof onReady === 'function') {
        onReady(store);
      }
    };

    renderAll();
    setupOfflineHandling();

    global.addEventListener('rusl:language-changed', () => {
      renderAll();
    });
  }

  RUSL.ui = {
    getCategoryGlyph,
    renderHeader,
    renderFooter,
    createLocationCardHtml,
    bindCardActions,
    bootstrapPage
  };
})(window);
