(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  let dictionary = {};
  let defaultLang = 'en';

  function interpolate(template, params) {
    if (!params) return template;
    return String(template).replace(/\{(\w+)\}/g, (_match, key) =>
      Object.prototype.hasOwnProperty.call(params, key) ? params[key] : `{${key}}`
    );
  }

  RUSL.i18n = {
    init(translations, fallbackLang) {
      dictionary = translations || {};
      defaultLang = fallbackLang || 'en';
      const active = RUSL.storage ? RUSL.storage.getLanguage() : defaultLang;
      document.documentElement.setAttribute('lang', active);
    },

    getLang() {
      return RUSL.storage ? RUSL.storage.getLanguage() : defaultLang;
    },

    t(key, params) {
      const lang = this.getLang();
      const langDict = dictionary[lang] || {};
      const fallbackDict = dictionary[defaultLang] || {};
      const raw =
        (Object.prototype.hasOwnProperty.call(langDict, key) && langDict[key]) ||
        (Object.prototype.hasOwnProperty.call(fallbackDict, key) && fallbackDict[key]) ||
        key;
      return interpolate(raw, params);
    },

    // Safely resolve multilingual fields { en, si, ta } with fallback (FR-048)
    pick(localizedObj, fallbackText) {
      if (!localizedObj) return fallbackText || '';
      if (typeof localizedObj === 'string') return localizedObj;
      const lang = this.getLang();
      return (
        localizedObj[lang] ||
        localizedObj[defaultLang] ||
        localizedObj.en ||
        fallbackText ||
        ''
      );
    },

    applyToDom(root) {
      const scope = root || document;
      scope.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = this.t(el.getAttribute('data-i18n'));
      });
      scope.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
        el.setAttribute('placeholder', this.t(el.getAttribute('data-i18n-placeholder')));
      });
      scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        el.setAttribute('aria-label', this.t(el.getAttribute('data-i18n-aria')));
      });
    }
  };
})(window);
