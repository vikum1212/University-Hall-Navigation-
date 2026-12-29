(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  const KEYS = {
    FAVOURITES: 'rusl_nav_favourites_v1',
    RECENT_SEARCHES: 'rusl_nav_recent_searches_v1',
    THEME: 'rusl_nav_theme_v1',
    LANGUAGE: 'rusl_nav_lang_v1',
    WALKING_SPEED: 'rusl_nav_speed_v1'
  };

  function safeGet(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_err) {
      return false;
    }
  }

  RUSL.storage = {
    getFavourites() {
      const list = safeGet(KEYS.FAVOURITES, []);
      return Array.isArray(list) ? list : [];
    },

    isFavourite(locationId) {
      return this.getFavourites().includes(locationId);
    },

    toggleFavourite(locationId) {
      const favs = this.getFavourites();
      const idx = favs.indexOf(locationId);
      let added = false;
      if (idx === -1) {
        favs.unshift(locationId);
        added = true;
      } else {
        favs.splice(idx, 1);
      }
      safeSet(KEYS.FAVOURITES, favs);
      global.dispatchEvent(new CustomEvent('rusl:favourites-changed', { detail: { favs, locationId, added } }));
      return added;
    },

    getRecentSearches() {
      const list = safeGet(KEYS.RECENT_SEARCHES, []);
      return Array.isArray(list) ? list : [];
    },

    addRecentSearch(query) {
      const cleaned = String(query || '').trim();
      if (!cleaned) return;
      const list = this.getRecentSearches().filter(
        (q) => q.toLowerCase() !== cleaned.toLowerCase()
      );
      list.unshift(cleaned);
      safeSet(KEYS.RECENT_SEARCHES, list.slice(0, 8));
      global.dispatchEvent(new CustomEvent('rusl:recent-changed'));
    },

    clearRecentSearches() {
      safeSet(KEYS.RECENT_SEARCHES, []);
      global.dispatchEvent(new CustomEvent('rusl:recent-changed'));
    },

    getTheme() {
      const saved = safeGet(KEYS.THEME, null);
      if (saved === 'light' || saved === 'dark') return saved;
      if (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    },

    setTheme(theme) {
      const next = theme === 'dark' ? 'dark' : 'light';
      safeSet(KEYS.THEME, next);
      document.documentElement.setAttribute('data-theme', next);
      global.dispatchEvent(new CustomEvent('rusl:theme-changed', { detail: { theme: next } }));
      return next;
    },

    getLanguage() {
      const saved = safeGet(KEYS.LANGUAGE, 'en');
      return ['en', 'si', 'ta'].includes(saved) ? saved : 'en';
    },

    setLanguage(lang) {
      const next = ['en', 'si', 'ta'].includes(lang) ? lang : 'en';
      safeSet(KEYS.LANGUAGE, next);
      document.documentElement.setAttribute('lang', next);
      global.dispatchEvent(new CustomEvent('rusl:language-changed', { detail: { lang: next } }));
      return next;
    },

    getWalkingSpeed() {
      const saved = safeGet(KEYS.WALKING_SPEED, 'normal');
      return ['slow', 'normal', 'fast'].includes(saved) ? saved : 'normal';
    },

    setWalkingSpeed(speed) {
      const next = ['slow', 'normal', 'fast'].includes(speed) ? speed : 'normal';
      safeSet(KEYS.WALKING_SPEED, next);
      global.dispatchEvent(new CustomEvent('rusl:speed-changed', { detail: { speed: next } }));
      return next;
    }
  };
})(window);
