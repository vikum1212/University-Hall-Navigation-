(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});
  const state = {
    query: '',
    category: 'all',
    sortBy: 'relevance',
    favouritesOnly: false
  };

  function readUrlParams() {
    const params = new URLSearchParams(global.location.search);
    if (params.has('q')) state.query = params.get('q') || '';
    if (params.has('category')) state.category = params.get('category') || 'all';
    if (params.get('fav') === '1') state.favouritesOnly = true;
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.query.trim()) params.set('q', state.query.trim());
    if (state.category !== 'all') params.set('category', state.category);
    if (state.favouritesOnly) params.set('fav', '1');
    const qs = params.toString();
    const nextUrl = qs ? `${global.location.pathname}?${qs}` : global.location.pathname;
    global.history.replaceState(null, '', nextUrl);
  }

  function renderDirectory(store) {
    const t = (k, p) => RUSL.i18n.t(k, p);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);

    const searchInput = document.getElementById('dir-search-input');
    const categorySelect = document.getElementById('dir-category-select');
    const sortSelect = document.getElementById('dir-sort-select');
    const favCheckbox = document.getElementById('dir-fav-only');
    const resultsCount = document.getElementById('dir-results-count');
    const resultsGrid = document.getElementById('dir-results-grid');
    const recentWrap = document.getElementById('dir-recent-wrap');

    // Populate category dropdown
    if (categorySelect) {
      categorySelect.innerHTML =
        `<option value="all">${t('search.allCategories')}</option>` +
        store.categories
          .map(
            (cat) =>
              `<option value="${cat.id}" ${state.category === cat.id ? 'selected' : ''}>${pick(cat.name)}</option>`
          )
          .join('');
    }

    if (searchInput && searchInput.value !== state.query) {
      searchInput.value = state.query;
    }
    if (sortSelect) sortSelect.value = state.sortBy;
    if (favCheckbox) favCheckbox.checked = state.favouritesOnly;

    // Recent search chips
    if (recentWrap) {
      const recents = RUSL.storage.getRecentSearches();
      if (recents.length === 0) {
        recentWrap.innerHTML = '';
      } else {
        recentWrap.innerHTML = `
          <span style="font-size:0.84rem;color:var(--text-muted);font-weight:600;">${t('search.recent')}:</span>
          ${recents
            .map((q) => `<button type="button" class="chip" data-recent-q="${q.replace(/"/g, '&quot;')}">${q}</button>`)
            .join('')}
          <button type="button" class="chip" id="dir-clear-recent">✕ ${t('search.clearRecent')}</button>
        `;
        recentWrap.querySelectorAll('[data-recent-q]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.query = btn.getAttribute('data-recent-q');
            if (searchInput) searchInput.value = state.query;
            syncUrl();
            renderDirectory(store);
          });
        });
        const clr = document.getElementById('dir-clear-recent');
        if (clr) {
          clr.addEventListener('click', () => {
            RUSL.storage.clearRecentSearches();
            renderDirectory(store);
          });
        }
      }
    }

    const matches = RUSL.search.query(store.locations, store.categoryMap, state);
    if (resultsCount) {
      resultsCount.textContent = t('search.resultsCount', { count: matches.length });
    }

    if (resultsGrid) {
      if (matches.length === 0) {
        resultsGrid.innerHTML = `
          <div class="info-panel" style="grid-column:1/-1;text-align:center;padding:36px 20px;">
            <h3 style="margin-bottom:8px;">${t('search.noResultsTitle')}</h3>
            <p style="max-width:520px;margin:0 auto 18px;">${t('search.noResultsHint')}</p>
            <button type="button" class="btn btn-primary" id="dir-reset-filters">${t('search.allCategories')}</button>
          </div>
        `;
        const resetBtn = document.getElementById('dir-reset-filters');
        if (resetBtn) {
          resetBtn.addEventListener('click', () => {
            state.query = '';
            state.category = 'all';
            state.favouritesOnly = false;
            syncUrl();
            renderDirectory(store);
          });
        }
      } else {
        resultsGrid.innerHTML = matches
          .map((m) =>
            RUSL.ui.createLocationCardHtml(m.location, store, {
              matchedField: state.query.trim() ? m.matchedField : null
            })
          )
          .join('');
        RUSL.ui.bindCardActions(resultsGrid);
      }
    }

    bindControlsOnce(store);
  }

  let controlsBound = false;
  function bindControlsOnce(store) {
    if (controlsBound) return;
    controlsBound = true;

    const form = document.getElementById('dir-search-form');
    const searchInput = document.getElementById('dir-search-input');
    const clearBtn = document.getElementById('dir-search-clear');
    const categorySelect = document.getElementById('dir-category-select');
    const sortSelect = document.getElementById('dir-sort-select');
    const favCheckbox = document.getElementById('dir-fav-only');

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        state.query = searchInput.value;
        if (state.query.trim()) RUSL.storage.addRecentSearch(state.query.trim());
        syncUrl();
        renderDirectory(store);
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.query = searchInput.value;
        syncUrl();
        renderDirectory(store);
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.query = '';
        searchInput.value = '';
        syncUrl();
        renderDirectory(store);
        searchInput.focus();
      });
    }

    if (categorySelect) {
      categorySelect.addEventListener('change', () => {
        state.category = categorySelect.value;
        syncUrl();
        renderDirectory(store);
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        state.sortBy = sortSelect.value;
        renderDirectory(store);
      });
    }

    if (favCheckbox) {
      favCheckbox.addEventListener('change', () => {
        state.favouritesOnly = favCheckbox.checked;
        syncUrl();
        renderDirectory(store);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    readUrlParams();
    RUSL.ui.bootstrapPage('directory', (store) => {
      renderDirectory(store);
    });
    global.addEventListener('rusl:favourites-changed', () => {
      if (RUSL.store && state.favouritesOnly) renderDirectory(RUSL.store);
    });
  });
})(window);
