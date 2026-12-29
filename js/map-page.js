(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});
  let mapController = null;
  let activeCategory = 'all';

  function renderMapPage(store) {
    const t = (k) => RUSL.i18n.t(k);
    const pick = (o, fb) => RUSL.i18n.pick(o, fb);

    const chipsEl = document.getElementById('map-category-chips');
    if (chipsEl) {
      chipsEl.innerHTML =
        `<button type="button" class="chip ${activeCategory === 'all' ? 'active' : ''}" data-map-cat="all" style="${activeCategory === 'all' ? 'background:var(--rusl-maroon);color:#fff;border-color:var(--rusl-maroon);' : ''}">${t('search.allCategories')}</button>` +
        store.categories
          .map((cat) => {
            const sel = activeCategory === cat.id;
            return `<button type="button" class="chip" data-map-cat="${cat.id}" style="${sel ? 'background:var(--rusl-maroon);color:#fff;border-color:var(--rusl-maroon);' : ''}">${RUSL.ui.getCategoryGlyph(cat.icon)} ${pick(cat.name)}</button>`;
          })
          .join('');

      chipsEl.querySelectorAll('[data-map-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = btn.getAttribute('data-map-cat');
          renderMapPage(store);
        });
      });
    }

    const filtered =
      activeCategory === 'all'
        ? store.locations
        : store.locations.filter((l) => l.category === activeCategory);

    const mapRoot = document.getElementById('full-map-root');
    if (mapRoot) {
      const prevMode = mapController ? mapController.mode : 'modern';
      mapController = RUSL.map.create(mapRoot, store, {
        locations: filtered,
        allowOriginalToggle: true,
        allowGps: true
      });
      if (prevMode === 'original') mapController.setMode('original');

      const params = new URLSearchParams(global.location.search);
      const focusId = params.get('focus');
      if (focusId) {
        mapController.focusLocation(focusId, true);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    RUSL.ui.bootstrapPage('map', (store) => {
      renderMapPage(store);
    });
  });
})(window);
