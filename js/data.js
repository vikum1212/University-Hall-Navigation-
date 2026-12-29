(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  function getBasePath() {
    if (typeof document !== 'undefined' && document.documentElement.dataset.basePath) {
      return document.documentElement.dataset.basePath;
    }
    return './';
  }

  let cachePromise = null;

  async function fetchJson(relativePath) {
    const url = getBasePath() + relativePath;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load ${relativePath} (${response.status})`);
    }
    return response.json();
  }

  RUSL.data = {
    getBasePath,

    resolveAsset(relativePath) {
      if (!relativePath) return getBasePath() + 'assets/images/placeholder.svg';
      if (/^https?:\/\//i.test(relativePath)) return relativePath;
      return getBasePath() + relativePath.replace(/^\.?\//, '');
    },

    async loadAll() {
      if (cachePromise) return cachePromise;
      cachePromise = Promise.all([
        fetchJson('data/config.json'),
        fetchJson('data/categories.json'),
        fetchJson('data/locations.json'),
        fetchJson('data/route-nodes.json'),
        fetchJson('data/route-segments.json'),
        fetchJson('data/translations.json')
      ]).then(([config, categories, locations, routeNodes, routeSegments, translations]) => {
        const categoryMap = new Map(categories.map((c) => [c.id, c]));
        const locationMap = new Map(locations.map((l) => [l.id, l]));
        const nodeMap = new Map(routeNodes.map((n) => [n.id, n]));
        const store = {
          config,
          categories,
          locations,
          routeNodes,
          routeSegments,
          translations,
          categoryMap,
          locationMap,
          nodeMap
        };
        RUSL.store = store;
        if (RUSL.i18n) {
          RUSL.i18n.init(translations, config.defaultLanguage || 'en');
        }
        return store;
      });
      return cachePromise;
    }
  };
})(window);
