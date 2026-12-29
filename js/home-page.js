(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});
  let homeMap = null;

  function renderHome(store) {
    const t = (k, p) => RUSL.i18n.t(k, p);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);
    const base = RUSL.data.getBasePath();

    // 1. Search form submission
    const searchForm = document.getElementById('home-search-form');
    const searchInput = document.getElementById('home-search-input');
    const clearBtn = document.getElementById('home-search-clear');

    if (searchForm && !searchForm.dataset.bound) {
      searchForm.dataset.bound = '1';
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = searchInput.value.trim();
        if (q) RUSL.storage.addRecentSearch(q);
        global.location.href = `${base}pages/directory.html?q=${encodeURIComponent(q)}`;
      });
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          searchInput.value = '';
          searchInput.focus();
        });
      }
    }

    // 2. Hero recent search chips
    const recentHero = document.getElementById('home-recent-chips');
    if (recentHero) {
      const recents = RUSL.storage.getRecentSearches();
      if (recents.length === 0) {
        recentHero.innerHTML = '';
      } else {
        recentHero.innerHTML = `
          <span>${t('search.recent')}:</span>
          ${recents
            .slice(0, 5)
            .map(
              (q) =>
                `<a class="chip" href="${base}pages/directory.html?q=${encodeURIComponent(q)}">${q}</a>`
            )
            .join('')}
          <button type="button" class="chip" id="home-clear-recent" style="opacity:0.85;">✕ ${t('search.clearRecent')}</button>
        `;
        const clr = document.getElementById('home-clear-recent');
        if (clr) {
          clr.addEventListener('click', () => {
            RUSL.storage.clearRecentSearches();
            renderHome(store);
          });
        }
      }
    }

    // 3. Categories Grid (all 11 confirmed categories, FR-006)
    const catGrid = document.getElementById('home-categories-grid');
    if (catGrid) {
      const counts = new Map();
      store.locations.forEach((loc) => {
        counts.set(loc.category, (counts.get(loc.category) || 0) + 1);
      });

      catGrid.innerHTML = store.categories
        .map((cat) => {
          const cnt = counts.get(cat.id) || 0;
          return `
            <a class="category-tile" href="${base}pages/directory.html?category=${encodeURIComponent(cat.id)}">
              <span class="category-icon" style="background:${cat.color};">${RUSL.ui.getCategoryGlyph(cat.icon)}</span>
              <span class="category-tile-info">
                <div class="category-tile-name">${pick(cat.name)}</div>
                <div class="category-tile-count">${cnt} ${cnt === 1 ? 'location' : 'locations'}</div>
              </span>
            </a>
          `;
        })
        .join('');
    }

    // 4. Interactive + Official Campus Map Overview (FR-003, FR-004, FR-021, FR-022)
    const mapRoot = document.getElementById('home-map-root');
    if (mapRoot) {
      if (!homeMap) {
        homeMap = RUSL.map.create(mapRoot, store, { allowOriginalToggle: true, allowGps: true });
      } else {
        // Re-render markers and toolbar labels on language switch
        const mode = homeMap.mode;
        homeMap = RUSL.map.create(mapRoot, store, { allowOriginalToggle: true, allowGps: true });
        homeMap.setMode(mode);
      }
    }

    // 5. Saved Favourites & Recent Searches section (FR-049 to FR-052)
    renderSavedSection(store);
  }

  function renderSavedSection(store) {
    const favGrid = document.getElementById('home-favourites-grid');
    if (!favGrid) return;
    const t = (k) => RUSL.i18n.t(k);
    const favIds = RUSL.storage.getFavourites();
    const favLocs = favIds.map((id) => store.locationMap.get(id)).filter(Boolean);

    if (favLocs.length === 0) {
      favGrid.innerHTML = `<div class="notice-box" style="grid-column:1/-1;">${t('home.noFavourites')}</div>`;
    } else {
      favGrid.innerHTML = favLocs.map((loc) => RUSL.ui.createLocationCardHtml(loc, store)).join('');
      RUSL.ui.bindCardActions(favGrid);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    RUSL.ui.bootstrapPage('home', (store) => {
      renderHome(store);
    });
    global.addEventListener('rusl:favourites-changed', () => {
      if (RUSL.store) renderSavedSection(RUSL.store);
    });
  });
})(window);
